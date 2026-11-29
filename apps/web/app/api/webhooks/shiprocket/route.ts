import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";

/**
 * Shiprocket Webhook Handler
 * Processes tracking updates from Shiprocket.
 *
 * Note: Shiprocket webhook signature verification varies by account.
 * We use a shared secret approach. Verify with your Shiprocket account docs.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.arrayBuffer();
  const rawBodyBuffer = Buffer.from(rawBody);

  // ── Verify signature (Shiprocket-specific) ────────────────────────────────
  const signature = request.headers.get("x-shiprocket-hmac-sha256");
  const webhookSecret = process.env.SHIPROCKET_WEBHOOK_SECRET;

  if (webhookSecret && signature) {
    const expectedSig = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBodyBuffer)
      .digest("hex");

    if (!crypto.timingSafeEqual(Buffer.from(expectedSig), Buffer.from(signature))) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBodyBuffer.toString("utf-8"));
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const awb = payload["awb"] as string | undefined;
  const status = payload["current_status"] as string | undefined;

  if (!awb) {
    return NextResponse.json({ error: "Missing AWB" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Map Shiprocket status to our internal shipment status
  const statusMap: Record<string, string> = {
    "Shipped": "shipped",
    "In Transit": "in_transit",
    "Out For Delivery": "out_for_delivery",
    "Delivered": "delivered",
    "NDR": "ndr",
    "RTO Initiated": "return_initiated",
    "RTO Delivered": "returned",
    "Cancelled": "cancelled",
  };

  const internalStatus = status ? (statusMap[status] ?? "in_transit") : undefined;

  if (internalStatus) {
    // Build a typed update — use separate queries for conditional fields
    await supabase
      .from("shipments")
      .update({
        status: internalStatus as import("@/lib/supabase/database.types").ShipmentStatus,
        tracking_events: payload as import("@/lib/supabase/database.types").Json,
        ...(internalStatus === "shipped" && { shipped_at: new Date().toISOString() }),
        ...(internalStatus === "delivered" && { delivered_at: new Date().toISOString() }),
      })
      .eq("awb", awb);
  }

  return NextResponse.json({ received: true });
}
