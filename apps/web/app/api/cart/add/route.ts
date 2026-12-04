import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkoutRateLimit } from "@/lib/redis/client";
import { getVariantAts } from "@/lib/catalogue/utils";
import { MAX_CART_LINE_QTY } from "@/lib/cart/types";
import {
  attachGuestSessionCookie,
  clearGuestSessionCookie,
  createGuestSessionToken,
  loadHydratedCart,
  mergeGuestCartForUser,
  resolveCartIdentity,
} from "@/lib/cart/server";

const AddToCartSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(MAX_CART_LINE_QTY),
});

/**
 * POST /api/cart/add
 *
 * Adds an item to the authenticated customer or guest cart. Server-side validates:
 * - Variant is active and product is active
 * - Real ATS inventory availability (without reserving stock before checkout)
 * - Quantity limits (accumulates existing line quantity cleanly)
 * - Establishes an HTTP-only `ph_session` cookie automatically for guest visitors
 */
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  const { success } = await checkoutRateLimit.limit(ip);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: z.infer<typeof AddToCartSchema>;
  try {
    body = AddToCartSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const adminDb = createAdminClient();

  const { data: variant } = await adminDb
    .from("product_variants")
    .select("id, sku, price_paise, active, products(status)")
    .eq("id", body.variantId)
    .maybeSingle();

  if (!variant || !variant.active) {
    return NextResponse.json({ error: "Item is not available" }, { status: 404 });
  }

  const product = Array.isArray(variant.products)
    ? variant.products[0]
    : variant.products;
  if (!product || product.status !== "active") {
    return NextResponse.json(
      { error: "Product is not available" },
      { status: 404 }
    );
  }

  const { data: balanceRows } = await adminDb
    .from("inventory_balances")
    .select("on_hand, reserved, safety_stock")
    .eq("variant_id", body.variantId);

  const availableStock = getVariantAts(balanceRows);
  if (availableStock <= 0) {
    return NextResponse.json(
      { error: "Selected variant is currently out of stock." },
      { status: 409 }
    );
  }

  const identity = await resolveCartIdentity(request);
  let cartId: string | null = null;
  let newGuestToken: string | null = null;
  let shouldClearGuestCookie = false;

  if (identity.userId) {
    if (identity.guestSessionToken) {
      await mergeGuestCartForUser({
        adminDb,
        userId: identity.userId,
        sessionToken: identity.guestSessionToken,
      });
      shouldClearGuestCookie = true;
    }

    const { data: existingCart } = await adminDb
      .from("carts")
      .select("id")
      .eq("user_id", identity.userId)
      .maybeSingle();

    if (existingCart) {
      cartId = existingCart.id;
    } else {
      const { data: created } = await adminDb
        .from("carts")
        .insert({ user_id: identity.userId })
        .select("id")
        .single();
      cartId = created?.id ?? null;
    }
  } else {
    const activeToken = identity.guestSessionToken ?? createGuestSessionToken();
    if (!identity.guestSessionToken) {
      newGuestToken = activeToken;
    }

    const { data: existingGuestCart } = await adminDb
      .from("carts")
      .select("id")
      .eq("session_id", activeToken)
      .is("user_id", null)
      .maybeSingle();

    if (existingGuestCart) {
      cartId = existingGuestCart.id;
    } else {
      const { data: createdGuestCart } = await adminDb
        .from("carts")
        .insert({ session_id: activeToken })
        .select("id")
        .single();
      cartId = createdGuestCart?.id ?? null;
    }
  }

  if (!cartId) {
    return NextResponse.json(
      { error: "Could not initialize shopping bag." },
      { status: 500 }
    );
  }

  const { data: existingLine } = await adminDb
    .from("cart_items")
    .select("quantity")
    .eq("cart_id", cartId)
    .eq("variant_id", body.variantId)
    .maybeSingle();

  const currentQty = existingLine?.quantity ?? 0;
  const targetQty = currentQty + body.quantity;

  if (targetQty > MAX_CART_LINE_QTY) {
    return NextResponse.json(
      {
        error: `Maximum ${MAX_CART_LINE_QTY} units allowed per variant in your bag.`,
      },
      { status: 409 }
    );
  }

  if (targetQty > availableStock) {
    return NextResponse.json(
      {
        error:
          currentQty > 0
            ? `Only ${availableStock} left in stock (${currentQty} already in your bag).`
            : `Only ${availableStock} left in stock.`,
        availableStock,
      },
      { status: 409 }
    );
  }

  const { error: upsertError } = await adminDb.from("cart_items").upsert(
    {
      cart_id: cartId,
      variant_id: body.variantId,
      quantity: targetQty,
      price_paise_snapshot: variant.price_paise,
    },
    {
      onConflict: "cart_id,variant_id",
      ignoreDuplicates: false,
    }
  );

  if (upsertError) {
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }

  const cart = await loadHydratedCart({
    adminDb,
    cartId,
    isAuthenticated: identity.isAuthenticated,
  });

  const response = NextResponse.json({ success: true, cartId, cart });
  if (newGuestToken) {
    attachGuestSessionCookie(response, newGuestToken);
  } else if (shouldClearGuestCookie) {
    clearGuestSessionCookie(response);
  }
  return response;
}
