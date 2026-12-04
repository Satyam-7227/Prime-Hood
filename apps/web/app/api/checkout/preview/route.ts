import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculateDiscount, calculateGST } from "@/lib/utils/index";

const FLAT_SHIPPING_PAISE = 0;
const FREE_SHIPPING_THRESHOLD_PAISE = 49900;

const PreviewSchema = z.object({
  couponCode: z.string().trim().max(64).optional(),
});

/**
 * POST /api/checkout/preview
 *
 * Server-authoritative pre-payment summary matching POST /api/checkout/begin
 * GST, shipping, and coupon rules without creating orders or reserving inventory.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: z.infer<typeof PreviewSchema> = {};
  try {
    const raw = await request.json();
    body = PreviewSchema.parse(raw ?? {});
  } catch {
    return NextResponse.json({ error: "Invalid preview request" }, { status: 400 });
  }

  const adminDb = createAdminClient();

  const { data: userProfile } = await adminDb
    .from("users")
    .select("id, status")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!userProfile || userProfile.status !== "active") {
    return NextResponse.json({ error: "Account not active" }, { status: 403 });
  }

  const { data: userCart } = await adminDb
    .from("carts")
    .select("id")
    .eq("user_id", userProfile.id)
    .maybeSingle();

  if (!userCart) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }

  const { data: cartItemsRaw } = await adminDb
    .from("cart_items")
    .select("id, quantity, variant_id")
    .eq("cart_id", userCart.id);

  if (!cartItemsRaw || cartItemsRaw.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }

  const variantIds = cartItemsRaw.map((ci) => ci.variant_id);
  const { data: variantsRaw } = await adminDb
    .from("product_variants")
    .select("id, sku, price_paise, active, product_id")
    .in("id", variantIds);

  const productIds = [...new Set((variantsRaw ?? []).map((v) => v.product_id))];
  const { data: productsRaw } = await adminDb
    .from("products")
    .select("id, status, gst_rate_bps")
    .in("id", productIds);

  const variantMap = new Map((variantsRaw ?? []).map((v) => [v.id, v]));
  const productMap = new Map((productsRaw ?? []).map((p) => [p.id, p]));

  let subtotalPaise = 0;
  let taxPaise = 0;

  for (const item of cartItemsRaw) {
    const variant = variantMap.get(item.variant_id);
    const product = variant ? productMap.get(variant.product_id) : null;
    if (!variant || !variant.active || product?.status !== "active") {
      return NextResponse.json(
        { error: `Item ${variant?.sku ?? item.variant_id} is no longer available` },
        { status: 409 }
      );
    }

    const gstRate = product.gst_rate_bps ?? 1200;
    const lineSubtotal = variant.price_paise * item.quantity;
    subtotalPaise += lineSubtotal;
    taxPaise += calculateGST(lineSubtotal, gstRate);
  }

  const shippingPaise =
    subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : FLAT_SHIPPING_PAISE;

  let discountPaise = 0;
  let couponCode: string | null = null;
  let couponError: string | null = null;

  if (body.couponCode) {
    const normalizedCode = body.couponCode.toUpperCase();
    const { data: coupon } = await adminDb
      .from("coupons")
      .select("*")
      .eq("code", normalizedCode)
      .eq("active", true)
      .maybeSingle();

    const now = new Date();
    if (!coupon) {
      couponError = "Invalid or expired coupon code.";
    } else if (
      new Date(coupon.valid_from) > now ||
      (coupon.valid_to && new Date(coupon.valid_to) < now)
    ) {
      couponError = "Coupon has expired.";
    } else if (
      coupon.usage_limit !== null &&
      coupon.usage_count >= coupon.usage_limit
    ) {
      couponError = "Coupon usage limit reached.";
    } else {
      const { count: userUsage } = await adminDb
        .from("coupon_usages")
        .select("*", { count: "exact", head: true })
        .eq("coupon_id", coupon.id)
        .eq("user_id", userProfile.id);

      if ((userUsage ?? 0) >= coupon.per_customer_limit) {
        couponError = "You have already used this coupon.";
      } else if (subtotalPaise < coupon.minimum_order_paise) {
        couponError = `Requires a minimum subtotal of ₹${Math.ceil(
          coupon.minimum_order_paise / 100
        )}.`;
      } else {
        discountPaise = calculateDiscount({
          subtotalPaise,
          discountType: coupon.discount_type as "fixed_paise" | "percentage",
          discountValue: coupon.discount_value,
          minimumOrderPaise: coupon.minimum_order_paise,
        });
        couponCode = coupon.code;
      }
    }
  }

  const totalPaise = Math.max(0, subtotalPaise + shippingPaise + taxPaise - discountPaise);

  return NextResponse.json({
    breakdown: {
      subtotalPaise,
      discountPaise,
      shippingPaise,
      taxPaise,
      totalPaise,
      couponCode,
    },
    couponError,
  });
}
