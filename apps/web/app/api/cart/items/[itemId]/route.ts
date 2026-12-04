import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVariantAts } from "@/lib/catalogue/utils";
import { MAX_CART_LINE_QTY } from "@/lib/cart/types";
import {
  isValidGuestSessionToken,
  loadHydratedCart,
  resolveCartIdentity,
} from "@/lib/cart/server";

const PatchQuantitySchema = z.object({
  quantity: z.number().int().min(0).max(MAX_CART_LINE_QTY),
});

async function resolveOwnedCartId(
  request: NextRequest,
  adminDb: ReturnType<typeof createAdminClient>
) {
  const identity = await resolveCartIdentity(request);
  if (!identity.userId && !identity.guestSessionToken) {
    return {
      error: NextResponse.json(
        { error: "Session expired or missing. Please refresh or add an item again." },
        { status: 401 }
      ),
    } as const;
  }

  if (identity.userId) {
    const { data } = await adminDb
      .from("carts")
      .select("id")
      .eq("user_id", identity.userId)
      .maybeSingle();
    return { cartId: data?.id ?? null, isAuthenticated: true } as const;
  }

  const { data } = await adminDb
    .from("carts")
    .select("id")
    .eq("session_id", identity.guestSessionToken!)
    .is("user_id", null)
    .maybeSingle();
  return { cartId: data?.id ?? null, isAuthenticated: false } as const;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  const { itemId } = await context.params;
  if (!isValidGuestSessionToken(itemId)) {
    return NextResponse.json({ error: "Invalid cart item ID." }, { status: 400 });
  }

  let body: z.infer<typeof PatchQuantitySchema>;
  try {
    body = PatchQuantitySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid quantity." }, { status: 400 });
  }

  const adminDb = createAdminClient();
  const owned = await resolveOwnedCartId(request, adminDb);
  if ("error" in owned) return owned.error;
  if (!owned.cartId) {
    return NextResponse.json({ error: "Shopping bag not found." }, { status: 404 });
  }

  const { data: existingItem } = await adminDb
    .from("cart_items")
    .select("id, variant_id")
    .eq("id", itemId)
    .eq("cart_id", owned.cartId)
    .maybeSingle();

  if (!existingItem) {
    return NextResponse.json({ error: "Item not found in bag." }, { status: 404 });
  }

  if (body.quantity === 0) {
    await adminDb
      .from("cart_items")
      .delete()
      .eq("id", itemId)
      .eq("cart_id", owned.cartId);

    const cart = await loadHydratedCart({
      adminDb,
      cartId: owned.cartId,
      isAuthenticated: owned.isAuthenticated,
    });
    return NextResponse.json({ cart });
  }

  const { data: variant } = await adminDb
    .from("product_variants")
    .select("id, price_paise, active, products(status)")
    .eq("id", existingItem.variant_id)
    .maybeSingle();

  const product = variant
    ? Array.isArray(variant.products)
      ? variant.products[0]
      : variant.products
    : null;

  if (!variant || !variant.active || !product || product.status !== "active") {
    return NextResponse.json(
      { error: "This item is no longer active. Please remove it from your bag." },
      { status: 409 }
    );
  }

  const { data: balanceRows } = await adminDb
    .from("inventory_balances")
    .select("on_hand, reserved, safety_stock")
    .eq("variant_id", existingItem.variant_id);

  const availableStock = getVariantAts(balanceRows);
  if (availableStock <= 0) {
    return NextResponse.json(
      { error: "Selected variant is currently out of stock.", availableStock: 0 },
      { status: 409 }
    );
  }

  if (body.quantity > availableStock) {
    return NextResponse.json(
      {
        error: `Only ${availableStock} available in stock.`,
        availableStock,
      },
      { status: 409 }
    );
  }

  const { error: updateError } = await adminDb
    .from("cart_items")
    .update({
      quantity: body.quantity,
      price_paise_snapshot: variant.price_paise,
    })
    .eq("id", itemId)
    .eq("cart_id", owned.cartId);

  if (updateError) {
    return NextResponse.json(
      { error: "Could not update quantity." },
      { status: 500 }
    );
  }

  const cart = await loadHydratedCart({
    adminDb,
    cartId: owned.cartId,
    isAuthenticated: owned.isAuthenticated,
  });

  return NextResponse.json({ cart });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  const { itemId } = await context.params;
  if (!isValidGuestSessionToken(itemId)) {
    return NextResponse.json({ error: "Invalid cart item ID." }, { status: 400 });
  }

  const adminDb = createAdminClient();
  const owned = await resolveOwnedCartId(request, adminDb);
  if ("error" in owned) return owned.error;
  if (!owned.cartId) {
    return NextResponse.json({ error: "Shopping bag not found." }, { status: 404 });
  }

  const { data: deleted, error: deleteError } = await adminDb
    .from("cart_items")
    .delete()
    .eq("id", itemId)
    .eq("cart_id", owned.cartId)
    .select("id")
    .maybeSingle();

  if (deleteError) {
    return NextResponse.json(
      { error: "Could not remove item from bag." },
      { status: 500 }
    );
  }

  if (!deleted) {
    return NextResponse.json({ error: "Item not found in bag." }, { status: 404 });
  }

  const cart = await loadHydratedCart({
    adminDb,
    cartId: owned.cartId,
    isAuthenticated: owned.isAuthenticated,
  });

  return NextResponse.json({ cart });
}
