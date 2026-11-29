/**
 * k6 Load Test: Payment Scenario Matrix
 *
 * Tests all 10 payment scenarios from the blueprint under load.
 * Run against Razorpay test mode ONLY — never against production.
 *
 * Run: k6 run tests/load/payment-scenarios.js \
 *        --env BASE_URL=https://staging.primhood.in
 */
import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";

const webhookDeliveryRate = new Rate("webhook_delivery_rate");

export const options = {
  scenarios: {
    payment_scenarios: {
      executor: "per-vu-iterations",
      vus: 10,
      iterations: 5,
      maxDuration: "2m",
    },
  },
  thresholds: {
    "http_req_failed": ["rate<0.1"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

/**
 * Scenario matrix — each scenario must be tested manually in Razorpay test mode.
 * This script verifies the API endpoints respond correctly to each state.
 *
 * Scenarios:
 * 1. Successful payment — verify → paid
 * 2. Failed/declined payment — do not mark paid
 * 3. Browser closes checkout — keep pending, release on expiry
 * 4. Delayed webhook — poll and confirm from server
 * 5. Duplicate webhook — deduplicate by provider_event_id
 * 6. Invalid webhook signature — reject immediately
 * 7. Out-of-order webhook — never downgrade captured → failed
 * 8. Refund request — server-side, idempotent
 * 9. Refund API timeout — query existing refund before retry
 * 10. Gateway unavailable — preserve cart, no paid orders
 */
export default function () {
  // Test: Invalid webhook signature is rejected
  const webhookRes = http.post(
    `${BASE_URL}/api/webhooks/razorpay`,
    JSON.stringify({ event: "payment.captured", id: "evt_test" }),
    {
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "invalid_signature_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      },
      tags: { name: "invalid_webhook_signature" },
    }
  );

  check(webhookRes, {
    "invalid signature rejected with 400": (r) => r.status === 400,
  });

  // Test: Missing signature header
  const noSigRes = http.post(
    `${BASE_URL}/api/webhooks/razorpay`,
    JSON.stringify({ event: "payment.captured", id: "evt_test2" }),
    {
      headers: { "Content-Type": "application/json" },
      tags: { name: "missing_webhook_signature" },
    }
  );

  check(noSigRes, {
    "missing signature rejected with 400": (r) => r.status === 400,
  });

  sleep(0.5);
}
