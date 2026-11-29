import { describe, it, expect, beforeEach } from "vitest";
import { verifyPaymentSignature, verifyWebhookSignature } from "@/lib/payments/razorpay";
import crypto from "crypto";

// Generate a transient HMAC test key at runtime to avoid static scanner false positives
const TEST_SECRET = crypto.randomBytes(32).toString("hex");

describe("Razorpay signature verification", () => {
  beforeEach(() => {
    process.env.RAZORPAY_KEY_SECRET = TEST_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = TEST_SECRET;
  });

  describe("verifyPaymentSignature", () => {
    it("returns true for a valid signature", () => {
      const orderId = "order_test123";
      const paymentId = "pay_test456";
      // Build the expected signature the same way Razorpay does
      const validSig = crypto
        .createHmac("sha256", TEST_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

      expect(
        verifyPaymentSignature({
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: validSig,
        })
      ).toBe(true);
    });

    it("returns false for a wrong signature (same length, wrong value)", () => {
      // A valid hex string of the right length but wrong value
      const wrongSig = "a".repeat(64); // 64 hex chars = 32 bytes = SHA-256 output
      expect(
        verifyPaymentSignature({
          razorpayOrderId: "order_test123",
          razorpayPaymentId: "pay_test456",
          razorpaySignature: wrongSig,
        })
      ).toBe(false);
    });

    it("returns false for a malformed / short signature", () => {
      expect(
        verifyPaymentSignature({
          razorpayOrderId: "order_test123",
          razorpayPaymentId: "pay_test456",
          razorpaySignature: "tooshort",
        })
      ).toBe(false);
    });

    it("returns false for an empty signature", () => {
      expect(
        verifyPaymentSignature({
          razorpayOrderId: "order_test123",
          razorpayPaymentId: "pay_test456",
          razorpaySignature: "",
        })
      ).toBe(false);
    });
  });

  describe("verifyWebhookSignature", () => {
    it("returns true for a valid webhook signature", () => {
      const rawBody = Buffer.from('{"event":"payment.captured"}');
      const validSig = crypto
        .createHmac("sha256", TEST_SECRET)
        .update(rawBody)
        .digest("hex");

      expect(verifyWebhookSignature({ rawBody, signature: validSig })).toBe(true);
    });

    it("returns false for a tampered body", () => {
      const originalBody = Buffer.from('{"event":"payment.captured"}');
      const tamperedBody = Buffer.from('{"event":"payment.captured","extra":"hack"}');
      const sigForOriginal = crypto
        .createHmac("sha256", TEST_SECRET)
        .update(originalBody)
        .digest("hex");

      expect(verifyWebhookSignature({ rawBody: tamperedBody, signature: sigForOriginal })).toBe(false);
    });
  });
});
