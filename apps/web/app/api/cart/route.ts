import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CHECKOUT_ROUTE_AVAILABLE,
  clearGuestSessionCookie,
  loadHydratedCart,
  mergeGuestCartForUser,
  resolveCartIdentity,
} from "@/lib/cart/server";
import { EMPTY_CART_PAYLOAD } from "@/lib/cart/types";

/**
 * GET /api/cart
 *
 * Returns the current customer's or guest's hydrated bag with live DB prices
 * and live inventory availability. Avoids DB queries/writes for completely fresh
 * visitors with no auth or session cookies.
 */
export async function GET(request: NextRequest) {
  const identity = await resolveCartIdentity(request);

  if (!identity.userId && !identity.guestSessionToken) {
    return NextResponse.json({
      cart: {
        ...EMPTY_CART_PAYLOAD,
        isAuthenticated: false,
        checkoutAvailable: CHECKOUT_ROUTE_AVAILABLE,
      },
    });
  }

  const adminDb = createAdminClient();
  let mergedNotice: string | null = null;
  let shouldClearGuestCookie = false;

  if (identity.userId && identity.guestSessionToken) {
    const mergeResult = await mergeGuestCartForUser({
      adminDb,
      userId: identity.userId,
      sessionToken: identity.guestSessionToken,
    });
    shouldClearGuestCookie = true;
    if (mergeResult.skippedCount > 0) {
      mergedNotice =
        "Some items from your guest bag were unavailable and were not carried over.";
    }
  }

  let cartId: string | null = null;
  if (identity.userId) {
    const { data: userCart } = await adminDb
      .from("carts")
      .select("id")
      .eq("user_id", identity.userId)
      .maybeSingle();
    cartId = userCart?.id ?? null;
  } else if (identity.guestSessionToken) {
    const { data: guestCart } = await adminDb
      .from("carts")
      .select("id")
      .eq("session_id", identity.guestSessionToken)
      .is("user_id", null)
      .maybeSingle();
    cartId = guestCart?.id ?? null;
  }

  const cart = await loadHydratedCart({
    adminDb,
    cartId,
    isAuthenticated: identity.isAuthenticated,
    mergedNotice,
  });

  const response = NextResponse.json({ cart });
  if (shouldClearGuestCookie) {
    clearGuestSessionCookie(response);
  }
  return response;
}
