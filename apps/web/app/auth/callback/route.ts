import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  clearGuestSessionCookie,
  getCustomerProfileIdByAuthId,
  mergeGuestCartForUser,
  readGuestSessionToken,
} from "@/lib/cart/server";

/**
 * Supabase Auth callback handler.
 * Exchanges the auth code for a session and redirects the user.
 * Required for email verification and OAuth flows.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");

  if (error) {
    console.error(`[Auth Callback] Error: ${error} — ${errorDescription}`);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(errorDescription ?? error)}`
    );
  }

  if (code) {
    const supabase = await createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    if (!exchangeError) {
      const safeNext = next.startsWith("/") ? next : "/";
      const response = NextResponse.redirect(`${origin}${safeNext}`);

      const guestToken = readGuestSessionToken(request);
      if (guestToken) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const adminDb = createAdminClient();
          const userId = await getCustomerProfileIdByAuthId(adminDb, user.id);
          if (userId) {
            await mergeGuestCartForUser({
              adminDb,
              userId,
              sessionToken: guestToken,
            });
            clearGuestSessionCookie(response);
          }
        }
      }

      return response;
    }

    console.error("[Auth Callback] Code exchange failed:", exchangeError.message);
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
