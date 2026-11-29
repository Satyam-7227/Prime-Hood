import { type NextRequest, NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeAuditLog, AUDIT_ACTIONS } from "@/lib/audit/logger";

/**
 * Razorpay Webhook Handler
 *
 * CRITICAL SECURITY RULES:
 * 1. Read raw body BEFORE any parsing (signature verification requires raw bytes)
 * 2. Verify HMAC signature before processing any event
 * 3. Deduplicate by provider_event_id (UNIQUE constraint in DB)
 * 4. Persist event metadata before acknowledging (respond 200 first if needed, process async)
 * 5. Apply valid state transitions only — never downgrade captured → failed
 * 6. All business actions (order status, inventory) happen in this handler, NOT browser callback
 *
 * Ref: https://razorpay.com/docs/webhooks/
 */
export async function POST(request: NextRequest) {
  // ── 1. Read raw body for signature verification ───────────────────────────
  const rawBody = await request.arrayBuffer();
  const rawBodyBuffer = Buffer.from(rawBody);
  const signature = request.headers.get("x-razorpay-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  // ── 2. Verify HMAC signature ──────────────────────────────────────────────
  let signatureValid = false;
  try {
    signatureValid = verifyWebhookSignature({
      rawBody: rawBodyBuffer,
      signature,
    });
  } catch {
    return NextResponse.json(
      { error: "Signature verification error" },
      { status: 400 }
    );
  }

  if (!signatureValid) {
    console.error("[Razorpay Webhook] Invalid signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // ── 3. Parse payload ──────────────────────────────────────────────────────
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBodyBuffer.toString("utf-8"));
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventId = payload["id"] as string | undefined;
  const eventType = payload["event"] as string | undefined;

  if (!eventId || !eventType) {
    return NextResponse.json({ error: "Missing event id/type" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // ── 4. Deduplicate — idempotent event processing ──────────────────────────
  const { data: existing } = await supabase
    .from("payment_events")
    .select("id, processing_state")
    .eq("provider_event_id", eventId)
    .single();

  if (existing) {
    // Already processed or being processed — respond OK to prevent Razorpay retries
    console.log(`[Razorpay Webhook] Duplicate event ${eventId}, state: ${existing.processing_state}`);
    return NextResponse.json({ received: true, duplicate: true });
  }

  // ── 5. Persist event BEFORE processing (outbox pattern) ──────────────────
  const { error: insertError } = await supabase
    .from("payment_events")
    .insert({
      provider_event_id: eventId,
      payment_id: null, // Will be linked during processing
      raw_payload_ref: eventId, // Store key reference — full payload saved to storage separately
      signature_valid: signatureValid,
      processing_state: "pending",
      received_at: new Date().toISOString(),
    });

  if (insertError) {
    console.error("[Razorpay Webhook] Failed to persist event:", insertError);
    // Still return 200 to avoid Razorpay marking as failed and retrying
    return NextResponse.json({ received: true });
  }

  // ── 6. Process event asynchronously ──────────────────────────────────────
  // For now, process inline. In Sprint 8, enqueue to BullMQ for reliability.
  try {
    await processRazorpayEvent(eventType, payload);

    await supabase
      .from("payment_events")
      .update({ processing_state: "processed", processed_at: new Date().toISOString() })
      .eq("provider_event_id", eventId);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[Razorpay Webhook] Processing failed for ${eventId}:`, message);

    await supabase
      .from("payment_events")
      .update({
        processing_state: "failed",
        error_message: message,
      })
      .eq("provider_event_id", eventId);

    // Still return 200 — we've persisted the event and will retry via reconciliation job
  }

  return NextResponse.json({ received: true });
}

/**
 * Process a verified, deduplicated Razorpay webhook event.
 * Apply only valid forward state transitions.
 */
async function processRazorpayEvent(
  eventType: string,
  payload: Record<string, unknown>
): Promise<void> {
  const supabase = createAdminClient();

  const paymentEntity = (payload["payload"] as Record<string, unknown>)?.["payment"] as
    | Record<string, unknown>
    | undefined;
  const paymentItem = (paymentEntity?.["entity"] as Record<string, unknown>) ?? {};
  const razorpayOrderId = paymentItem["order_id"] as string | undefined;

  switch (eventType) {
    case "payment.captured":
    case "order.paid": {
      if (!razorpayOrderId) return;

      // Find our internal payment record
      const { data: payment } = await supabase
        .from("payments")
        .select("id, order_id, status")
        .eq("provider_order_id", razorpayOrderId)
        .single();

      if (!payment) {
        console.error(`[Webhook] No payment found for Razorpay order ${razorpayOrderId}`);
        return;
      }

      // Only transition forward — never downgrade captured → failed
      if (payment.status === "captured") return; // Already processed

      await supabase
        .from("payments")
        .update({
          status: "captured",
          provider_payment_id: paymentItem["id"] as string,
          method: paymentItem["method"] as string,
          verified_at: new Date().toISOString(),
        })
        .eq("id", payment.id);

      // Transition order status
      await supabase
        .from("orders")
        .update({ status: "paid" })
        .eq("id", payment.order_id)
        .eq("status", "pending_payment"); // Only if still pending

      await writeAuditLog({
        actorId: null,
        actorRole: null,
        action: AUDIT_ACTIONS.PAYMENT_VERIFIED,
        entity: "payments",
        entityId: payment.id,
        after: { eventType, razorpayOrderId },
      });

      // TODO Sprint 5: Consume inventory reservation, enqueue confirmation email, enqueue shipping job
      break;
    }

    case "payment.failed": {
      if (!razorpayOrderId) return;

      const { data: payment } = await supabase
        .from("payments")
        .select("id, order_id, status")
        .eq("provider_order_id", razorpayOrderId)
        .single();

      if (!payment || payment.status === "captured") return; // Never downgrade captured

      await supabase
        .from("payments")
        .update({ status: "failed" })
        .eq("id", payment.id);

      await writeAuditLog({
        actorId: null,
        actorRole: null,
        action: AUDIT_ACTIONS.PAYMENT_FAILED,
        entity: "payments",
        entityId: payment.id,
        after: { eventType, razorpayOrderId },
      });

      // TODO Sprint 5: Release inventory reservation
      break;
    }

    case "refund.created":
    case "refund.processed": {
      const refundEntity = (payload["payload"] as Record<string, unknown>)?.["refund"] as
        | Record<string, unknown>
        | undefined;
      const refundItem = (refundEntity?.["entity"] as Record<string, unknown>) ?? {};
      const providerRefundId = refundItem["id"] as string;

      await supabase
        .from("refunds")
        .update({ status: "processed", provider_refund_id: providerRefundId })
        .eq("provider_refund_id", providerRefundId);
      break;
    }

    case "refund.failed": {
      const refundEntity = (payload["payload"] as Record<string, unknown>)?.["refund"] as
        | Record<string, unknown>
        | undefined;
      const refundItem = (refundEntity?.["entity"] as Record<string, unknown>) ?? {};
      const providerRefundId = refundItem["id"] as string;

      await supabase
        .from("refunds")
        .update({ status: "failed" })
        .eq("provider_refund_id", providerRefundId);

      await writeAuditLog({
        actorId: null,
        actorRole: null,
        action: AUDIT_ACTIONS.REFUND_FAILED,
        entity: "refunds",
        after: { providerRefundId },
      });
      break;
    }

    default:
      console.log(`[Razorpay Webhook] Unhandled event type: ${eventType}`);
  }
}
