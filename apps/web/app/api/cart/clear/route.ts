import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadHydratedCart } from "@/lib/cart/server";

/**
 * POST /api/cart/clear
 *
 * Clears the authenticated user's own shopping bag items (called after
 * server-verified payment confirmation) and returns the hydrated empty cart.
 */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminDb = createAdminClient();
  const { data: userProfile } = await adminDb
    .from("users")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!userProfile) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const { data: userCart } = await adminDb
    .from("carts")
    .select("id")
    .eq("user_id", userProfile.id)
    .maybeSingle();

  if (userCart) {
    await adminDb.from("cart_items").delete().eq("cart_id", userCart.id);
  }

  const cart = await loadHydratedCart({
    adminDb,
    cartId: userCart?.id ?? null,
    isAuthenticated: true,
  });

  return NextResponse.json({ cart });
}
