import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  clearGuestSessionCookie,
  getCustomerProfileIdByAuthId,
  loadHydratedCart,
  mergeGuestCartForUser,
  readGuestSessionToken,
} from "@/lib/cart/server";

/**
 * POST /api/cart/merge
 *
 * Called right after client sign-in so any guest bag stored under `ph_session`
 * safely merges into the authenticated customer's bag with live price & stock validation.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminDb = createAdminClient();
  const userId = await getCustomerProfileIdByAuthId(adminDb, user.id);
  if (!userId) {
    return NextResponse.json({ error: "Customer profile not found" }, { status: 404 });
  }

  const sessionToken = readGuestSessionToken(request);
  const { merged, skippedCount } = await mergeGuestCartForUser({
    adminDb,
    userId,
    sessionToken,
  });

  const { data: userCart } = await adminDb
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  const mergedNotice =
    skippedCount > 0
      ? "Some items from your guest bag were unavailable and were not carried over."
      : null;

  const cart = await loadHydratedCart({
    adminDb,
    cartId: userCart?.id ?? null,
    isAuthenticated: true,
    mergedNotice,
  });

  const response = NextResponse.json({ merged, skippedCount, cart });
  clearGuestSessionCookie(response);
  return response;
}
