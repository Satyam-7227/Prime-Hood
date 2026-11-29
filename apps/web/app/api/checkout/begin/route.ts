import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkoutRateLimit } from "@/lib/redis/client";
import { reserveInventory } from "@/lib/inventory/reservation";
import { createRazorpayOrder } from "@/lib/payments/razorpay";
import { writeAuditLog, AUDIT_ACTIONS } from "@/lib/audit/logger";
import { calculateGST, calculateDiscount, generateToken } from "@/lib/utils/index";

const RESERVATION_TTL_MINUTES = 15;

// Shipping rates — in a real implementation this comes from Shiprocket serviceability API
const FLAT_SHIPPING_PAISE = 0; // Free shipping (configure per business rules)
const FREE_SHIPPING_THRESHOLD_PAISE = 49900; // Free above ₹499

const CheckoutSchema = z.object({
  cartId: z.string().uuid(),
  addressId: z.string().uuid(),
  couponCode: z.string().optional(),
  idempotencyKey: z.string().min(16).max(128), // Client-generated, prevents double-click
});

/**
 * POST /api/checkout/begin
 *
 * Server-side checkout initiation:
 * 1. Validate authenticated session
 * 2. Rate limit
 * 3. Load cart items with authoritative prices from DB
 * 4. Validate coupon server-side
 * 5. Calculate totals (server always wins — never trust browser totals)
 * 6. Reserve inventory atomically in PostgreSQL transaction
 * 7. Create Razorpay order
 * 8. Create internal order record (pending_payment)
 * 9. Return checkout payload to browser (never the secret key)
 */
export async function POST(request: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ── Rate limit ────────────────────────────────────────────────────────────
  const { success: rateLimitOk } = await checkoutRateLimit.limit(user.id);
  if (!rateLimitOk) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 }
    );
  }

  // ── Validate input ────────────────────────────────────────────────────────
  let body: z.infer<typeof CheckoutSchema>;
  try {
    body = CheckoutSchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json({ error: "Invalid request", details: err }, { status: 400 });
  }

  const adminDb = createAdminClient();

  // ── Load user profile ─────────────────────────────────────────────────────
  const { data: userProfile } = await adminDb
    .from("users")
    .select("id, status")
    .eq("auth_user_id", user.id)
    .single();

  if (!userProfile || userProfile.status !== "active") {
    return NextResponse.json({ error: "Account not active" }, { status: 403 });
  }

  // ── Idempotency check ─────────────────────────────────────────────────────
  // If this checkout was already started (browser sent twice), return existing order
  const { data: existingOrder } = await adminDb
    .from("orders")
    .select("id, order_number, status")
    .eq("idempotency_key", body.idempotencyKey)
    .eq("user_id", userProfile.id)
    .single();

  if (existingOrder && existingOrder.status === "pending_payment") {
    // Return the existing payment details to resume
    const { data: existingPayment } = await adminDb
      .from("payments")
      .select("provider_order_id, amount_paise")
      .eq("order_id", existingOrder.id)
      .single();

    if (existingPayment) {
      return NextResponse.json({
        orderId: existingOrder.id,
        orderNumber: existingOrder.order_number,
        razorpayOrderId: existingPayment.provider_order_id,
        amountPaise: existingPayment.amount_paise,
        currency: "INR",
        razorpayKeyId: process.env.RAZORPAY_KEY_ID, // Public key — safe to send
      });
    }
  }

  // ── Verify cart ownership (IDOR guard) ────────────────────────────────────
  const { data: userCart } = await adminDb
    .from("carts")
    .select("id")
    .eq("id", body.cartId)
    .eq("user_id", userProfile.id)
    .single();

  if (!userCart) {
    return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
  }

  // ── Load cart with authoritative prices ───────────────────────────────────
  const { data: cartItemsRaw } = await adminDb
    .from("cart_items")
    .select("id, quantity, variant_id")
    .eq("cart_id", userCart.id);

  if (!cartItemsRaw || cartItemsRaw.length === 0) {
    return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
  }

  // Load variants and products separately
  const variantIds = cartItemsRaw.map((ci) => ci.variant_id);
  const { data: variantsRaw } = await adminDb
    .from("product_variants")
    .select("id, sku, size, colour, fit, price_paise, active, product_id")
    .in("id", variantIds);

  const productIds = [...new Set((variantsRaw ?? []).map((v) => v.product_id))];
  const { data: productsRaw } = await adminDb
    .from("products")
    .select("id, name, status, tax_category, gst_rate_bps")
    .in("id", productIds);

  const variantMap = new Map((variantsRaw ?? []).map((v) => [v.id, v]));
  const productMap = new Map((productsRaw ?? []).map((p) => [p.id, p]));

  // Validate all items are still available
  for (const item of cartItemsRaw) {
    const variant = variantMap.get(item.variant_id);
    const product = variant ? productMap.get(variant.product_id) : null;
    if (!variant || !variant.active || product?.status !== "active") {
      return NextResponse.json(
        { error: `Item ${variant?.sku ?? item.variant_id} is no longer available` },
        { status: 409 }
      );
    }
  }

  // ── Load address ──────────────────────────────────────────────────────────
  const { data: address } = await adminDb
    .from("addresses")
    .select("*")
    .eq("id", body.addressId)
    .eq("user_id", userProfile.id)
    .single();

  if (!address) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }

  // ── Calculate totals (server is authoritative) ────────────────────────────
  let subtotalPaise = 0;
  let taxPaise = 0;

  const lineItems = cartItemsRaw.map((item) => {
    const variant = variantMap.get(item.variant_id)!;
    const product = productMap.get(variant.product_id)!;
    const unitPrice = variant.price_paise;
    const gstRate = product.gst_rate_bps ?? 1200;
    const lineTax = calculateGST(unitPrice * item.quantity, gstRate);

    subtotalPaise += unitPrice * item.quantity;
    taxPaise += lineTax;

    return {
      variantId: item.variant_id,
      sku: variant.sku,
      name: product.name,
      size: variant.size ?? "",
      colour: variant.colour ?? "",
      quantity: item.quantity,
      unitPricePaise: unitPrice,
      taxPaise: lineTax,
      gstRateBps: gstRate,
    };
  });

  // ── Shipping calculation ──────────────────────────────────────────────────
  const shippingPaise = subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE
    ? 0
    : FLAT_SHIPPING_PAISE;

  // ── Coupon validation ─────────────────────────────────────────────────────
  let discountPaise = 0;
  let couponCode: string | null = null;

  if (body.couponCode) {
    const { data: coupon } = await adminDb
      .from("coupons")
      .select("*")
      .eq("code", body.couponCode.toUpperCase())
      .eq("active", true)
      .single();

    if (!coupon) {
      return NextResponse.json({ error: "Invalid or expired coupon code" }, { status: 400 });
    }

    // Check validity window
    const now = new Date();
    if (new Date(coupon.valid_from) > now || (coupon.valid_to && new Date(coupon.valid_to) < now)) {
      return NextResponse.json({ error: "Coupon has expired" }, { status: 400 });
    }

    // Check usage limits
    if (coupon.usage_limit !== null && coupon.usage_count >= coupon.usage_limit) {
      return NextResponse.json({ error: "Coupon usage limit reached" }, { status: 400 });
    }

    // Check per-customer limit
    const { count: userUsage } = await adminDb
      .from("coupon_usages")
      .select("*", { count: "exact" })
      .eq("coupon_id", coupon.id)
      .eq("user_id", userProfile.id);

    if ((userUsage ?? 0) >= coupon.per_customer_limit) {
      return NextResponse.json({ error: "You have already used this coupon" }, { status: 400 });
    }

    discountPaise = calculateDiscount({
      subtotalPaise,
      discountType: coupon.discount_type as "fixed_paise" | "percentage",
      discountValue: coupon.discount_value,
      minimumOrderPaise: coupon.minimum_order_paise,
    });

    couponCode = coupon.code;
  }

  const totalPaise = subtotalPaise + shippingPaise + taxPaise - discountPaise;

  if (totalPaise <= 0) {
    return NextResponse.json({ error: "Invalid order total" }, { status: 400 });
  }

  // ── Reserve inventory atomically ──────────────────────────────────────────
  const reservationRefs: string[] = [];
  for (const item of lineItems) {
    const ref = `${body.idempotencyKey}:${item.variantId}`;
    try {
      await reserveInventory({
        variantId: item.variantId,
        quantity: item.quantity,
        reference: ref,
        expiresAt: new Date(Date.now() + RESERVATION_TTL_MINUTES * 60 * 1000),
        actorId: userProfile.id,
      });
      reservationRefs.push(ref);
    } catch (err) {
      // Release any reservations already made in this checkout
      const { releaseReservation } = await import("@/lib/inventory/reservation");
      for (const reservedRef of reservationRefs) {
        await releaseReservation({ reference: reservedRef, reason: "abandoned", actorId: null }).catch(() => {});
      }

      const message = err instanceof Error ? err.message : "Stock error";
      if (message === "INSUFFICIENT_STOCK") {
        return NextResponse.json(
          { error: `Sorry, "${item.name}" (${item.size}) is out of stock.` },
          { status: 409 }
        );
      }
      throw err;
    }
  }

  // ── Create Razorpay order (server-side) ───────────────────────────────────
  const razorpayOrder = await createRazorpayOrder({
    amountPaise: totalPaise,
    currency: "INR",
    receipt: body.idempotencyKey.slice(0, 40),
    notes: { userId: userProfile.id },
  });

  // ── Create internal order (pending_payment) ───────────────────────────────
  const orderNumber = `PH-${new Date().getFullYear()}-${generateToken(8).toUpperCase()}`;

  const { data: order, error: orderError } = await adminDb
    .from("orders")
    .insert({
      order_number: orderNumber,
      user_id: userProfile.id,
      address_snapshot: address,
      coupon_code: couponCode,
      subtotal_paise: subtotalPaise,
      discount_paise: discountPaise,
      shipping_paise: shippingPaise,
      tax_paise: taxPaise,
      total_paise: totalPaise,
      status: "pending_payment",
      idempotency_key: body.idempotencyKey,
    })
    .select("id, order_number")
    .single();

  if (orderError || !order) {
    throw new Error(`Failed to create order: ${orderError?.message}`);
  }

  // ── Insert order items (immutable snapshot) ───────────────────────────────
  await adminDb.from("order_items").insert(
    lineItems.map((item) => ({
      order_id: order.id,
      variant_id: item.variantId,
      sku_snapshot: item.sku,
      item_snapshot: {
        name: item.name,
        size: item.size,
        colour: item.colour,
        unit_price_paise: item.unitPricePaise,
      },
      quantity: item.quantity,
      unit_price_paise: item.unitPricePaise,
      tax_paise: item.taxPaise,
      reservation_ref: `${body.idempotencyKey}:${item.variantId}`,
    }))
  );

  // ── Create payment record ─────────────────────────────────────────────────
  await adminDb.from("payments").insert({
    order_id: order.id,
    provider: "razorpay",
    provider_order_id: razorpayOrder.id,
    amount_paise: totalPaise,
    currency: "INR",
    status: "created",
  });

  await writeAuditLog({
    actorId: userProfile.id,
    actorRole: null,
    action: AUDIT_ACTIONS.ORDER_CREATED,
    entity: "orders",
    entityId: order.id,
    after: { orderNumber, totalPaise, razorpayOrderId: razorpayOrder.id },
  });

  // ── Return checkout payload (NEVER return secret key) ─────────────────────
  return NextResponse.json({
    orderId: order.id,
    orderNumber: order.order_number,
    razorpayOrderId: razorpayOrder.id,
    amountPaise: totalPaise,
    currency: "INR",
    razorpayKeyId: process.env.RAZORPAY_KEY_ID, // Public key ID only — safe to send
    breakdown: {
      subtotalPaise,
      discountPaise,
      shippingPaise,
      taxPaise,
      totalPaise,
    },
  });
}
