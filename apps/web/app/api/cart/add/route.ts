import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkoutRateLimit } from "@/lib/redis/client";

const AddToCartSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10),
});

/**
 * POST /api/cart/add
 *
 * Adds an item to the cart. Server-side validates:
 * - Variant is active and product is active
 * - Quantity is within limits
 * - Snapshots the current server price (recalculated at checkout)
 *
 * Does NOT reserve inventory — that happens at checkout.
 * ATS shown on frontend is an estimate; server is authoritative at checkout.
 */
export async function POST(request: NextRequest) {
  // ── Rate limit ────────────────────────────────────────────────────────────
  const ip = request.headers.get("x-forwarded-for") ?? "unknown";
  const { success } = await checkoutRateLimit.limit(ip);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  // ── Validate input ────────────────────────────────────────────────────────
  let body: z.infer<typeof AddToCartSchema>;
  try {
    body = AddToCartSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const adminDb = createAdminClient();

  // ── Validate variant ──────────────────────────────────────────────────────
  const { data: variant } = await adminDb
    .from("product_variants")
    .select("id, sku, price_paise, active, products(status)")
    .eq("id", body.variantId)
    .single();

  if (!variant || !variant.active) {
    return NextResponse.json({ error: "Item is not available" }, { status: 404 });
  }

  const product = Array.isArray(variant.products) ? variant.products[0] : variant.products;
  if (!product || product.status !== "active") {
    return NextResponse.json({ error: "Product is not available" }, { status: 404 });
  }

  // ── Get or create cart ────────────────────────────────────────────────────
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let cartId: string;

  if (user) {
    // Logged-in: use user's cart
    const { data: userProfile } = await adminDb
      .from("users")
      .select("id")
      .eq("auth_user_id", user.id)
      .single();

    if (!userProfile) return NextResponse.json({ error: "User not found" }, { status: 404 });

    let { data: cart } = await adminDb
      .from("carts")
      .select("id")
      .eq("user_id", userProfile.id)
      .single();

    if (!cart) {
      const { data: newCart } = await adminDb
        .from("carts")
        .insert({ user_id: userProfile.id })
        .select("id")
        .single();
      cart = newCart;
    }

    cartId = cart!.id;
  } else {
    // Guest: use session ID from cookie
    const sessionId = request.cookies.get("ph_session")?.value;
    if (!sessionId) {
      return NextResponse.json({ error: "No session. Please log in or accept cookies." }, { status: 401 });
    }

    let { data: cart } = await adminDb
      .from("carts")
      .select("id")
      .eq("session_id", sessionId)
      .single();

    if (!cart) {
      const { data: newCart } = await adminDb
        .from("carts")
        .insert({ session_id: sessionId })
        .select("id")
        .single();
      cart = newCart;
    }

    cartId = cart!.id;
  }

  // ── Upsert cart item ──────────────────────────────────────────────────────
  const { error: upsertError } = await adminDb
    .from("cart_items")
    .upsert(
      {
        cart_id: cartId,
        variant_id: body.variantId,
        quantity: body.quantity,
        price_paise_snapshot: variant.price_paise, // Server price snapshot
      },
      {
        onConflict: "cart_id,variant_id",
        ignoreDuplicates: false,
      }
    );

  if (upsertError) {
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }

  return NextResponse.json({ success: true, cartId });
}
