import { type NextRequest, type NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getProductAssetUrl, getVariantAts } from "@/lib/catalogue/utils";
import {
  EMPTY_CART_PAYLOAD,
  MAX_CART_LINE_QTY,
  type CartItemDTO,
  type CartLineStatus,
  type CartPayload,
} from "@/lib/cart/types";

export const PH_SESSION_COOKIE = "ph_session";
export const CHECKOUT_ROUTE_AVAILABLE = false; // Enabled in Sprint 2 Phase 5 once /checkout page exists

const GUEST_TOKEN_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidGuestSessionToken(token?: string | null): token is string {
  return Boolean(token && GUEST_TOKEN_REGEX.test(token.trim()));
}

export function createGuestSessionToken(): string {
  return crypto.randomUUID();
}

export function readGuestSessionToken(request: NextRequest): string | null {
  const raw = request.cookies.get(PH_SESSION_COOKIE)?.value;
  return isValidGuestSessionToken(raw) ? raw.trim() : null;
}

export function attachGuestSessionCookie(
  response: NextResponse,
  sessionToken: string
): void {
  response.cookies.set(PH_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export function clearGuestSessionCookie(response: NextResponse): void {
  response.cookies.set(PH_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.value.length > 0);
}

/**
 * Pure helper computing safe merged quantity when uniting guest + user bag lines.
 */
export function computeMergedQuantity(
  existingUserQty: number,
  guestQty: number,
  availableStock: number,
  maxLineQty = MAX_CART_LINE_QTY
): number {
  if (availableStock <= 0) return 0;
  const combined = Math.max(0, existingUserQty) + Math.max(0, guestQty);
  return Math.min(maxLineQty, availableStock, combined);
}

/**
 * Pure helper evaluating line availability and server subtotal from validated items.
 */
export function summarizeCartPayload(
  cartId: string | null,
  items: CartItemDTO[],
  options: {
    isAuthenticated: boolean;
    checkoutAvailable?: boolean;
    mergedNotice?: string | null;
  }
): CartPayload {
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalPaise = items.reduce(
    (sum, item) =>
      item.status === "unavailable" ? sum : sum + item.lineTotalPaise,
    0
  );
  const hasUnavailableItems = items.some((i) => i.status === "unavailable");
  const hasInsufficientStock = items.some(
    (i) => i.status === "out_of_stock" || i.status === "insufficient_stock"
  );
  const checkoutReady =
    items.length > 0 && !hasUnavailableItems && !hasInsufficientStock;

  return {
    cartId,
    isAuthenticated: options.isAuthenticated,
    checkoutAvailable: options.checkoutAvailable ?? CHECKOUT_ROUTE_AVAILABLE,
    checkoutReady,
    items,
    totalQuantity,
    subtotalPaise,
    hasUnavailableItems,
    hasInsufficientStock,
    mergedNotice: options.mergedNotice ?? null,
  };
}

type AdminDbClient = ReturnType<typeof createAdminClient>;

export async function getCustomerProfileIdByAuthId(
  adminDb: AdminDbClient,
  authUserId: string
): Promise<string | null> {
  const { data } = await adminDb
    .from("users")
    .select("id")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  return data?.id ?? null;
}

/**
 * Merges a guest cart (identified strictly by validated `ph_session` cookie)
 * into an authenticated customer's cart.
 * - Matches duplicate variants and sums quantities capped at min(MAX_CART_LINE_QTY, live ATS).
 * - Skips inactive products/variants or completely out-of-stock lines cleanly.
 * - Deletes the guest cart row when finished so it is never re-merged.
 */
export async function mergeGuestCartForUser(params: {
  adminDb: AdminDbClient;
  userId: string;
  sessionToken: string | null;
}): Promise<{ merged: boolean; skippedCount: number }> {
  const { adminDb, userId, sessionToken } = params;
  if (!isValidGuestSessionToken(sessionToken)) {
    return { merged: false, skippedCount: 0 };
  }

  const { data: guestCart } = await adminDb
    .from("carts")
    .select("id")
    .eq("session_id", sessionToken)
    .is("user_id", null)
    .maybeSingle();

  if (!guestCart) {
    return { merged: false, skippedCount: 0 };
  }

  const { data: guestItems } = await adminDb
    .from("cart_items")
    .select("id, variant_id, quantity, price_paise_snapshot")
    .eq("cart_id", guestCart.id);

  if (!guestItems || guestItems.length === 0) {
    await adminDb.from("carts").delete().eq("id", guestCart.id);
    return { merged: false, skippedCount: 0 };
  }

  // Ensure destination user cart exists.
  let { data: userCart } = await adminDb
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (!userCart) {
    const { data: created } = await adminDb
      .from("carts")
      .insert({ user_id: userId })
      .select("id")
      .single();
    userCart = created;
  }

  if (!userCart) {
    return { merged: false, skippedCount: guestItems.length };
  }

  const guestVariantIds = guestItems.map((i) => i.variant_id);
  const [variantsRes, balancesRes, existingUserItemsRes] = await Promise.all([
    adminDb
      .from("product_variants")
      .select("id, product_id, price_paise, active")
      .in("id", guestVariantIds),
    adminDb
      .from("inventory_balances")
      .select("variant_id, on_hand, reserved, safety_stock")
      .in("variant_id", guestVariantIds),
    adminDb
      .from("cart_items")
      .select("variant_id, quantity")
      .eq("cart_id", userCart.id),
  ]);

  const variants = variantsRes.data ?? [];
  const productIds = [...new Set(variants.map((v) => v.product_id))];
  const productsRes =
    productIds.length > 0
      ? await adminDb
          .from("products")
          .select("id, status")
          .in("id", productIds)
      : { data: [] as Array<{ id: string; status: string }> };

  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const productStatusMap = new Map(
    (productsRes.data ?? []).map((p) => [p.id, p.status])
  );
  const userQtyMap = new Map(
    (existingUserItemsRes.data ?? []).map((i) => [i.variant_id, i.quantity])
  );

  const balancesByVariant = new Map<
    string,
    Array<{ on_hand: number; reserved: number; safety_stock: number }>
  >();
  for (const row of balancesRes.data ?? []) {
    const list = balancesByVariant.get(row.variant_id) ?? [];
    list.push(row);
    balancesByVariant.set(row.variant_id, list);
  }

  let mergedAny = false;
  let skippedCount = 0;

  for (const guestItem of guestItems) {
    const variant = variantMap.get(guestItem.variant_id);
    const productStatus = variant
      ? productStatusMap.get(variant.product_id)
      : undefined;

    if (!variant || !variant.active || productStatus !== "active") {
      skippedCount += 1;
      continue;
    }

    const ats = getVariantAts(balancesByVariant.get(guestItem.variant_id));
    const existingQty = userQtyMap.get(guestItem.variant_id) ?? 0;
    const nextQty = computeMergedQuantity(existingQty, guestItem.quantity, ats);

    if (nextQty <= 0) {
      skippedCount += 1;
      continue;
    }

    await adminDb.from("cart_items").upsert(
      {
        cart_id: userCart.id,
        variant_id: guestItem.variant_id,
        quantity: nextQty,
        price_paise_snapshot: variant.price_paise,
      },
      { onConflict: "cart_id,variant_id", ignoreDuplicates: false }
    );
    mergedAny = true;
  }

  // Delete guest cart cleanly after merge attempt so ph_session cannot replay.
  await adminDb.from("carts").delete().eq("id", guestCart.id);

  return { merged: mergedAny, skippedCount };
}

/**
 * Hydrates a cart's items using authoritative database prices, active status,
 * live ATS stock, and primary product photography.
 */
export async function loadHydratedCart(params: {
  adminDb: AdminDbClient;
  cartId: string | null;
  isAuthenticated: boolean;
  mergedNotice?: string | null;
}): Promise<CartPayload> {
  const { adminDb, cartId, isAuthenticated, mergedNotice = null } = params;

  if (!cartId) {
    return {
      ...EMPTY_CART_PAYLOAD,
      isAuthenticated,
      checkoutAvailable: CHECKOUT_ROUTE_AVAILABLE,
      mergedNotice,
    };
  }

  const { data: rawItems } = await adminDb
    .from("cart_items")
    .select("id, variant_id, quantity, price_paise_snapshot")
    .eq("cart_id", cartId)
    .order("created_at", { ascending: true });

  if (!rawItems || rawItems.length === 0) {
    return {
      ...EMPTY_CART_PAYLOAD,
      cartId,
      isAuthenticated,
      checkoutAvailable: CHECKOUT_ROUTE_AVAILABLE,
      mergedNotice,
    };
  }

  const variantIds = rawItems.map((i) => i.variant_id);
  const [variantsRes, balancesRes] = await Promise.all([
    adminDb
      .from("product_variants")
      .select(
        "id, product_id, sku, size, colour, fit, price_paise, compare_at_paise, active"
      )
      .in("id", variantIds),
    adminDb
      .from("inventory_balances")
      .select("variant_id, on_hand, reserved, safety_stock")
      .in("variant_id", variantIds),
  ]);

  const variants = variantsRes.data ?? [];
  const productIds = [...new Set(variants.map((v) => v.product_id))];

  const [productsRes, mediaRes] =
    productIds.length > 0
      ? await Promise.all([
          adminDb
            .from("products")
            .select("id, name, slug, status")
            .in("id", productIds),
          adminDb
            .from("product_media")
            .select("product_id, variant_id, storage_key, media_type, sort_order")
            .in("product_id", productIds)
            .eq("media_type", "image")
            .order("sort_order", { ascending: true }),
        ])
      : [{ data: [] }, { data: [] }];

  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const productMap = new Map((productsRes.data ?? []).map((p) => [p.id, p]));

  const balancesByVariant = new Map<
    string,
    Array<{ on_hand: number; reserved: number; safety_stock: number }>
  >();
  for (const row of balancesRes.data ?? []) {
    const list = balancesByVariant.get(row.variant_id) ?? [];
    list.push(row);
    balancesByVariant.set(row.variant_id, list);
  }

  const mediaByProduct = new Map<
    string,
    Array<{ variant_id: string | null; storage_key: string; sort_order: number }>
  >();
  for (const m of mediaRes.data ?? []) {
    const list = mediaByProduct.get(m.product_id) ?? [];
    list.push(m);
    mediaByProduct.set(m.product_id, list);
  }

  const items: CartItemDTO[] = rawItems.map((row) => {
    const variant = variantMap.get(row.variant_id);
    const product = variant ? productMap.get(variant.product_id) : undefined;
    const isAvailable = Boolean(
      variant && variant.active && product && product.status === "active"
    );
    const availableStock = isAvailable
      ? getVariantAts(balancesByVariant.get(row.variant_id))
      : 0;

    let status: CartLineStatus = "ok";
    if (!isAvailable) {
      status = "unavailable";
    } else if (availableStock <= 0) {
      status = "out_of_stock";
    } else if (row.quantity > availableStock) {
      status = "insufficient_stock";
    }

    const unitPricePaise =
      isAvailable && variant ? variant.price_paise : row.price_paise_snapshot;

    const productMedia = product ? mediaByProduct.get(product.id) ?? [] : [];
    const variantSpecific = productMedia.find(
      (m) => m.variant_id === row.variant_id
    );
    const chosenMedia = variantSpecific ?? productMedia[0] ?? null;

    return {
      id: row.id,
      variantId: row.variant_id,
      productId: product?.id ?? null,
      productName: product?.name ?? "Unavailable Piece",
      productSlug: product?.slug ?? null,
      sku: variant?.sku ?? "UNAVAILABLE",
      size: variant?.size ?? null,
      colour: variant?.colour ?? null,
      fit: variant?.fit ?? null,
      quantity: row.quantity,
      unitPricePaise,
      compareAtPaise: variant?.compare_at_paise ?? null,
      lineTotalPaise: unitPricePaise * row.quantity,
      imageUrl: getProductAssetUrl(chosenMedia?.storage_key),
      availableStock,
      maxQuantity: Math.min(MAX_CART_LINE_QTY, Math.max(0, availableStock)),
      status,
    };
  });

  return summarizeCartPayload(cartId, items, {
    isAuthenticated,
    mergedNotice,
  });
}

/**
 * Resolves the active user or guest identity from request/cookies cleanly.
 */
export async function resolveCartIdentity(request: NextRequest): Promise<{
  isAuthenticated: boolean;
  userId: string | null;
  guestSessionToken: string | null;
}> {
  const guestSessionToken = readGuestSessionToken(request);

  // Skip Supabase Auth roundtrip for completely fresh anonymous visitors without cookies.
  if (!hasSupabaseAuthCookie(request)) {
    return {
      isAuthenticated: false,
      userId: null,
      guestSessionToken,
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        isAuthenticated: false,
        userId: null,
        guestSessionToken,
      };
    }

    const adminDb = createAdminClient();
    const userId = await getCustomerProfileIdByAuthId(adminDb, user.id);
    if (!userId) {
      return {
        isAuthenticated: false,
        userId: null,
        guestSessionToken,
      };
    }

    return {
      isAuthenticated: true,
      userId,
      guestSessionToken,
    };
  } catch {
    return {
      isAuthenticated: false,
      userId: null,
      guestSessionToken,
    };
  }
}
