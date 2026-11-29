import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loginRateLimit } from "@/lib/redis/client";

/**
 * Next.js 16 Proxy — runs on every matched request before page/route handler.
 *
 * Responsibilities:
 * 1. Refresh Supabase session tokens (keep user logged in)
 * 2. Protect admin routes — redirect to login if not authenticated (fail closed)
 * 3. Protect account routes — redirect to login if not authenticated (fail closed)
 * 4. Apply rate limiting on auth endpoints
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── Webhook routes bypass session handling ───────────────────────────────
  // Webhooks verify HMAC signatures directly in their handlers
  if (pathname.startsWith("/api/webhooks/")) {
    return NextResponse.next();
  }

  // ── Rate limit on login route ────────────────────────────────────────────
  if (pathname === "/api/auth/login" && request.method === "POST") {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const { success } = await loginRateLimit.limit(ip);

    if (!success) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again in 15 minutes." },
        { status: 429 }
      );
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Fail closed for protected routes if Supabase is not configured yet
  if (!supabaseUrl || !supabaseAnonKey) {
    if (pathname.startsWith("/account") || pathname.startsWith("/admin")) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirectTo", pathname);
      if (pathname.startsWith("/admin")) {
        loginUrl.searchParams.set("admin", "1");
      }
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // ── Create response and Supabase client for session refresh ─────────────
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // IMPORTANT: getUser() must be called to validate & refresh session
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    // Network/placeholder URL in dev or CI smoke tests — fail closed on protected paths
    user = null;
  }

  // ── Protect account routes ────────────────────────────────────────────────
  if (pathname.startsWith("/account") && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ── Protect admin routes ──────────────────────────────────────────────────
  // Role & MFA enforcement happen inside AdminLayout & admin API handlers
  if (pathname.startsWith("/admin") && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", pathname);
    loginUrl.searchParams.set("admin", "1");
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths EXCEPT:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - Public assets
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
