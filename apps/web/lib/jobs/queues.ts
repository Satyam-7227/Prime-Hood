import { Queue } from "bullmq";

/**
 * BullMQ Job Queue definitions (lazy-initialized).
 *
 * BullMQ requires an ioredis-compatible TCP Redis connection (not Upstash REST).
 * Set REDIS_URL to a standard Redis connection string:
 *   redis://:password@hostname:port   (plain)
 *   rediss://:password@hostname:port  (TLS — e.g. Upstash native Redis endpoint)
 *
 * Queues are constructed lazily when first accessed so `next build` never
 * attempts an active Redis TCP socket connection during route collection.
 *
 * RULE: Use the transactional outbox pattern for jobs that
 * must run after a database commit (e.g., sending order confirmation email).
 * Never enqueue a job before the DB commit is confirmed.
 */

function parseRedisConnection() {
  const url = process.env.REDIS_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Missing REDIS_URL for BullMQ job queues in production");
    }
    return { host: "127.0.0.1", port: 6379 };
  }
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: parseInt(parsed.port || "6379", 10),
      password: parsed.password || undefined,
      tls: parsed.protocol === "rediss:" ? {} : undefined,
    };
  } catch {
    return { host: "127.0.0.1", port: 6379 };
  }
}

let _emailQueue: Queue | null = null;
let _shippingQueue: Queue | null = null;
let _webhookQueue: Queue | null = null;
let _maintenanceQueue: Queue | null = null;

/** Email notifications (order confirmed, shipped, refunded, etc.) */
export function getEmailQueue(): Queue {
  if (!_emailQueue) {
    _emailQueue = new Queue("email", {
      connection: parseRedisConnection(),
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });
  }
  return _emailQueue;
}

/** Shipping jobs (create Shiprocket order, fetch label, track) */
export function getShippingQueue(): Queue {
  if (!_shippingQueue) {
    _shippingQueue = new Queue("shipping", {
      connection: parseRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });
  }
  return _shippingQueue;
}

/** Webhook processing (payment events that need async action) */
export function getWebhookQueue(): Queue {
  if (!_webhookQueue) {
    _webhookQueue = new Queue("webhook-processing", {
      connection: parseRedisConnection(),
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 1000 },
        removeOnComplete: 200,
        removeOnFail: 1000,
      },
    });
  }
  return _webhookQueue;
}

/** Scheduled maintenance (cleanup expired reservations, reconciliation) */
export function getMaintenanceQueue(): Queue {
  if (!_maintenanceQueue) {
    _maintenanceQueue = new Queue("maintenance", {
      connection: parseRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 10000 },
        removeOnComplete: 10,
        removeOnFail: 100,
      },
    });
  }
  return _maintenanceQueue;
}

// ── Job payload types ─────────────────────────────────────────────────────────

export interface EmailJobPayload {
  type:
    | "order_confirmed"
    | "order_shipped"
    | "order_delivered"
    | "refund_initiated"
    | "refund_processed"
    | "account_verification"
    | "password_reset"
    | "return_approved"
    | "return_rejected";
  to: string;
  orderId?: string;
  orderNumber?: string;
  data?: Record<string, unknown>;
}

export interface ShippingJobPayload {
  type: "create_shipment" | "fetch_label" | "sync_tracking" | "cancel_shipment";
  orderId: string;
  shipmentId?: string;
  awb?: string;
}

export interface MaintenanceJobPayload {
  type: "cleanup_expired_reservations" | "payment_reconciliation" | "shipping_sync";
}

// ── Queue helpers ─────────────────────────────────────────────────────────────

export async function enqueueEmail(
  payload: EmailJobPayload,
  options?: { delay?: number }
) {
  return getEmailQueue().add(payload.type, payload, {
    delay: options?.delay,
    jobId: options?.delay
      ? undefined
      : `${payload.type}:${payload.to}:${Date.now()}`,
  });
}

export async function enqueueShipping(payload: ShippingJobPayload) {
  return getShippingQueue().add(payload.type, payload, {
    jobId: `${payload.type}:${payload.orderId}`,
  });
}

/**
 * Enqueue a one-off maintenance job.
 * Recurring schedules (cron) are set up via queue.upsertJobScheduler() in
 * the worker process (apps/worker) — not in .add() calls.
 */
export async function enqueueMaintenance(payload: MaintenanceJobPayload) {
  return getMaintenanceQueue().add(payload.type, payload, {
    jobId: `${payload.type}:${Date.now()}`,
  });
}

/**
 * Register recurring maintenance schedules on a Queue instance.
 * Call once from your worker/server bootstrap — NOT on every request.
 */
export async function registerMaintenanceSchedules() {
  const queue = getMaintenanceQueue();
  await queue.upsertJobScheduler(
    "cleanup_expired_reservations_cron",
    { pattern: "*/5 * * * *" }, // Every 5 minutes
    {
      name: "cleanup_expired_reservations",
      data: {
        type: "cleanup_expired_reservations",
      } satisfies MaintenanceJobPayload,
    }
  );
  await queue.upsertJobScheduler(
    "payment_reconciliation_cron",
    { pattern: "30 20 * * *" }, // Daily at 20:30 UTC = 02:00 IST
    {
      name: "payment_reconciliation",
      data: { type: "payment_reconciliation" } satisfies MaintenanceJobPayload,
    }
  );
}
