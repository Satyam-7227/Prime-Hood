import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyPaymentSignature, fetchPaymentStatus } from "@/lib/payments/razorpay";
import { consumeReservation } from "@/lib/inventory/reservation";
import { writeAuditLog, AUDIT_ACTIONS } from "@/lib/audit/logger";

const VerifySchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
  orderId: z.string().uuid(),
});

/**
 * POST /api/checkout/verify
 *
 * Called by browser after Razorpay Checkout SDK callback.
 *
 * CRITICAL: This is NOT what marks an order as paid.
 * The webhook handler is authoritative. This route:
 * 1. Verifies the browser-provided signature
 * 2. Fetches canonical payment status from Razorpay API
 * 3. If confirmed paid: transitions order and returns success
 * 4. If pending/uncertain: returns "verifying" status (do NOT show paid)
 *
 * The webhook handler will independently confirm and finalize.
 * This route handles the user-facing UX only.
 */
export async function POST(request: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // ── Validate input ────────────────────────────────────────────────────────
  let body: z.infer<typeof VerifySchema>;
  try {
    body = VerifySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const adminDb = createAdminClient();

  // ── Load order — verify ownership ────────────────────────────────────────
  const { data: userProfile } = await adminDb
    .from("users")
    .select("id")
    .eq("auth_user_id", user.id)
    .single();

  if (!userProfile) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { data: order } = await adminDb
    .from("orders")
    .select("id, order_number, status, user_id, total_paise")
    .eq("id", body.orderId)
    .eq("user_id", userProfile.id) // IDOR protection: must own this order
    .single();

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  // Already paid — idempotent
  if (order.status === "paid" || order.status === "processing") {
    return NextResponse.json({ status: "paid", orderNumber: order.order_number });
  }

  if (order.status !== "pending_payment") {
    return NextResponse.json({ error: "Order is not awaiting payment" }, { status: 409 });
  }

  // ── Verify signature (required before any action) ─────────────────────────
  const signatureValid = verifyPaymentSignature({
    razorpayOrderId: body.razorpayOrderId,
    razorpayPaymentId: body.razorpayPaymentId,
    razorpaySignature: body.razorpaySignature,
  });

  if (!signatureValid) {
    await writeAuditLog({
      actorId: userProfile.id,
      actorRole: null,
      action: "payment:invalid_signature",
      entity: "orders",
      entityId: order.id,
      after: { razorpayOrderId: body.razorpayOrderId },
    });
    return NextResponse.json({ error: "Payment verification failed" }, { status: 400 });
  }

  // ── Fetch canonical status from Razorpay API ──────────────────────────────
  // Never trust the browser alone — always confirm from the provider
  let canonicalStatus: string;
  let canonicalOrderId: string | undefined;
  let canonicalAmountPaise: number | undefined;
  try {
    const payment = await fetchPaymentStatus(body.razorpayPaymentId);
    canonicalStatus = payment.status as string;
    canonicalOrderId = payment.order_id as string | undefined;
    canonicalAmountPaise = Number(payment.amount);
  } catch (err) {
    // Network error — cannot confirm yet
    console.error("[Checkout Verify] Failed to fetch Razorpay status:", err);
    return NextResponse.json({
      status: "verifying",
      message: "Payment is being verified. We will confirm your order shortly.",
      orderNumber: order.order_number,
    });
  }

  if (
    canonicalOrderId !== body.razorpayOrderId ||
    canonicalAmountPaise !== order.total_paise
  ) {
    return NextResponse.json(
      { error: "Payment details do not match order" },
      { status: 400 }
    );
  }

  if (canonicalStatus === "captured") {
    // ── Payment confirmed — update order ─────────────────────────────────
    await adminDb
      .from("payments")
      .update({
        status: "captured",
        provider_payment_id: body.razorpayPaymentId,
        verified_at: new Date().toISOString(),
      })
      .eq("provider_order_id", body.razorpayOrderId)
      .eq("order_id", order.id);

    await adminDb
      .from("orders")
      .update({ status: "paid" })
      .eq("id", order.id)
      .eq("status", "pending_payment"); // Only update if still pending

    // Consume inventory reservations
    const { data: orderItems } = await adminDb
      .from("order_items")
      .select("reservation_ref")
      .eq("order_id", order.id);

    for (const item of orderItems ?? []) {
      if (item.reservation_ref) {
        await consumeReservation({
          reference: item.reservation_ref,
          orderId: order.id,
          actorId: null,
        }).catch((err) => console.error("[Checkout Verify] Reservation consume failed:", err));
      }
    }

    await writeAuditLog({
      actorId: userProfile.id,
      actorRole: null,
      action: AUDIT_ACTIONS.PAYMENT_VERIFIED,
      entity: "orders",
      entityId: order.id,
      after: { status: "paid", paymentId: body.razorpayPaymentId },
    });

    // TODO Sprint 8: Enqueue confirmation email via BullMQ
    // TODO Sprint 6: Enqueue shipping/fulfilment job

    return NextResponse.json({ status: "paid", orderNumber: order.order_number });
  }

  if (canonicalStatus === "failed") {
    await adminDb
      .from("payments")
      .update({ status: "failed" })
      .eq("provider_order_id", body.razorpayOrderId);

    return NextResponse.json(
      { status: "failed", message: "Payment was declined. Please try again." },
      { status: 402 }
    );
  }

  // Status is authorized/created — not yet captured
  // This can happen with auto-capture delay or payment in progress
  return NextResponse.json({
    status: "verifying",
    message: "Payment is being processed. We will confirm your order shortly.",
    orderNumber: order.order_number,
  });
}
