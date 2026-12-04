import type { Metadata } from "next";
import Script from "next/script";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isValidGuestSessionToken,
  loadHydratedCart,
  mergeGuestCartForUser,
  PH_SESSION_COOKIE,
} from "@/lib/cart/server";
import { EMPTY_CART_PAYLOAD } from "@/lib/cart/types";
import type { SavedAddress } from "@/components/account/address-manager";
import type { CheckoutBreakdown } from "@/lib/checkout/types";
import { calculateGST } from "@/lib/utils/index";
import { CheckoutClient } from "@/components/checkout/checkout-client";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

const FLAT_SHIPPING_PAISE = 0;
const FREE_SHIPPING_THRESHOLD_PAISE = 49900;

export default async function CheckoutPage() {
  const cookieStore = await cookies();
  const rawSession = cookieStore.get(PH_SESSION_COOKIE)?.value;
  const guestSessionToken = isValidGuestSessionToken(rawSession)
    ? rawSession.trim()
    : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const adminDb = createAdminClient();
  let cart = { ...EMPTY_CART_PAYLOAD };
  let initialProfile: {
    name: string | null;
    email: string;
    phone: string | null;
  } | null = null;
  let initialAddresses: SavedAddress[] = [];
  let initialBreakdown: CheckoutBreakdown | null = null;

  if (user) {
    const { data: profile } = await supabase
      .from("users")
      .select("id, name, email, phone")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (profile) {
      initialProfile = {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
      };

      if (guestSessionToken) {
        await mergeGuestCartForUser({
          adminDb,
          userId: profile.id,
          sessionToken: guestSessionToken,
        });
      }

      const [cartRes, addressesRes] = await Promise.all([
        adminDb
          .from("carts")
          .select("id")
          .eq("user_id", profile.id)
          .maybeSingle(),
        supabase
          .from("addresses")
          .select(
            "id, recipient, phone, line1, line2, city, state, postal_code, country, is_default, created_at"
          )
          .eq("user_id", profile.id)
          .order("is_default", { ascending: false })
          .order("created_at", { ascending: false }),
      ]);

      initialAddresses = (addressesRes.data ?? []) as SavedAddress[];
      cart = await loadHydratedCart({
        adminDb,
        cartId: cartRes.data?.id ?? null,
        isAuthenticated: true,
      });

      // Compute exact server GST breakdown matching /api/checkout/begin
      if (cart.items.length > 0 && cart.checkoutReady) {
        const productIds = [
          ...new Set(
            cart.items
              .map((i) => i.productId)
              .filter((id): id is string => Boolean(id))
          ),
        ];
        const { data: productsGst } =
          productIds.length > 0
            ? await adminDb
                .from("products")
                .select("id, gst_rate_bps")
                .in("id", productIds)
            : { data: [] as Array<{ id: string; gst_rate_bps: number | null }> };

        const gstMap = new Map(
          (productsGst ?? []).map((p) => [p.id, p.gst_rate_bps ?? 1200])
        );

        let taxPaise = 0;
        for (const item of cart.items) {
          const bps = item.productId ? gstMap.get(item.productId) ?? 1200 : 1200;
          taxPaise += calculateGST(item.lineTotalPaise, bps);
        }

        const shippingPaise =
          cart.subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE
            ? 0
            : FLAT_SHIPPING_PAISE;

        initialBreakdown = {
          subtotalPaise: cart.subtotalPaise,
          taxPaise,
          shippingPaise,
          discountPaise: 0,
          totalPaise: cart.subtotalPaise + shippingPaise + taxPaise,
          couponCode: null,
        };
      }
    }
  } else if (guestSessionToken) {
    const { data: guestCart } = await adminDb
      .from("carts")
      .select("id")
      .eq("session_id", guestSessionToken)
      .is("user_id", null)
      .maybeSingle();

    cart = await loadHydratedCart({
      adminDb,
      cartId: guestCart?.id ?? null,
      isAuthenticated: false,
    });
  }

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
      <CheckoutClient
        initialCart={cart}
        isAuthenticated={Boolean(initialProfile)}
        initialProfile={initialProfile}
        initialAddresses={initialAddresses}
        initialBreakdown={initialBreakdown}
      />
    </>
  );
}
