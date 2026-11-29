import Razorpay from "razorpay";
import crypto from "crypto";

/**
 * Razorpay server-side adapter.
 *
 * SECURITY RULES (non-negotiable):
 * 1. Never use this in browser/client code.
 * 2. Never trust browser-submitted payment status.
 * 3. Always verify signatures before processing.
 * 4. Always fetch canonical payment status from Razorpay API after signature verification.
 * 5. Mark orders paid only after trusted server-side verification.
 */

let _razorpayInstance: Razorpay | null = null;

function getRazorpay(): Razorpay {
  if (!_razorpayInstance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error("Razorpay credentials not configured — server only");
    }

    _razorpayInstance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }
  return _razorpayInstance;
}

/**
 * Create a Razorpay order.
 * Amount must be in PAISE (integer). Never in rupees.
 */
export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency: "INR";
  receipt: string;
  notes?: Record<string, string>;
}) {
  const rp = getRazorpay();
  return rp.orders.create({
    amount: params.amountPaise,
    currency: params.currency,
    receipt: params.receipt,
    notes: params.notes ?? {},
  });
}

/**
 * Verify Razorpay payment signature.
 * Call this BEFORE marking any order as paid.
 * Returns true if signature is valid.
 */
export function verifyPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) throw new Error("RAZORPAY_KEY_SECRET not set");

  const body = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(body)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "hex");
  let incomingBuf: Buffer;
  try {
    incomingBuf = Buffer.from(params.razorpaySignature, "hex");
  } catch {
    return false;
  }
  // timingSafeEqual requires equal-length buffers
  if (expectedBuf.length !== incomingBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, incomingBuf);
}

/**
 * Verify Razorpay webhook signature.
 * Uses raw body bytes — must be called before JSON parsing.
 */
export function verifyWebhookSignature(params: {
  rawBody: Buffer;
  signature: string;
}): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) throw new Error("RAZORPAY_WEBHOOK_SECRET not set");

  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(params.rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "hex");
  let incomingBuf: Buffer;
  try {
    incomingBuf = Buffer.from(params.signature, "hex");
  } catch {
    return false;
  }
  if (expectedBuf.length !== incomingBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, incomingBuf);
}

/**
 * Fetch canonical payment status directly from Razorpay API.
 * Use this to reconcile pending/uncertain payments.
 * Never rely only on the browser callback or webhook for payment confirmation.
 */
export async function fetchPaymentStatus(razorpayPaymentId: string) {
  const rp = getRazorpay();
  return rp.payments.fetch(razorpayPaymentId);
}

/**
 * Initiate a refund via Razorpay.
 * Always use an idempotency key to prevent duplicate refunds.
 * Check existing refund status before retrying — do NOT blindly retry.
 */
export async function createRefund(params: {
  razorpayPaymentId: string;
  amountPaise: number;
  notes?: Record<string, string>;
}) {
  const rp = getRazorpay();
  return rp.payments.refund(params.razorpayPaymentId, {
    amount: params.amountPaise,
    notes: params.notes ?? {},
  });
}

/**
 * Fetch a specific refund by ID.
 * Use to check refund status before retrying.
 */
export async function fetchRefund(razorpayRefundId: string) {
  const rp = getRazorpay();
  return rp.refunds.fetch(razorpayRefundId);
}
