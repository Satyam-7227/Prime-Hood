# ADR-001: Monorepo with pnpm workspaces

**Date:** 2026-11-29  
**Status:** Accepted  
**Deciders:** Principal Architect

## Context

We need a codebase structure for a full-stack Next.js application with shared types, test infrastructure, and future potential for additional packages (worker, mobile).

## Decision

Use a pnpm monorepo with workspaces, initially containing one app (`apps/web`) and a `packages/` directory for shared code.

## Consequences

**Positive:**
- Single CI pipeline for all code
- Shared TypeScript types between app and future workers
- Easier dependency management and deduplication
- Clear separation between app code and shared utilities

**Negative:**
- Slightly more complex project setup than a single Next.js app
- pnpm workspace commands require `--filter` prefix

## Alternatives rejected

- **Single Next.js app at root**: Harder to add workers/packages later without restructuring
- **Separate repos**: Broken type safety between services, complex CI

---

# ADR-002: Supabase (Managed Postgres + Auth + Storage + Realtime)

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Use Supabase for PostgreSQL hosting, authentication, object storage, and realtime subscriptions.

## Consequences

**Positive:**
- Managed infrastructure reduces operational burden for a small team
- Built-in RLS policies enforce data isolation at the DB layer
- Auth includes email verification, password reset, OAuth out of the box
- Storage handles private/public buckets with signed URLs
- Realtime for inventory websocket without extra infrastructure

**Negative:**
- Vendor lock-in; mitigation: use standard PostgreSQL SQL, can migrate to self-hosted or another managed provider

---

# ADR-003: PostgreSQL row-locking for inventory (not Redis-only)

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Inventory reservations use PostgreSQL `SELECT ... FOR UPDATE` row-locking inside a transaction. Redis coordinates UI and rate limiting only.

## Rationale

Redis can evict data under memory pressure. A Redis-only lock cannot guarantee no oversell if the lock expires or is lost. PostgreSQL provides ACID transactions and durable persistence.

## Implementation

The `reserve_inventory` PostgreSQL function acquires a row lock, checks ATS, increments reserved, and creates the reservation atomically in one transaction. See migration `008_atomic_inventory_functions.sql`.

---

# ADR-004: Razorpay for payments (India)

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Use Razorpay as the primary payment gateway.

## Rationale

- Widest UPI/card/netbanking support for Indian customers
- Hosted checkout removes PCI scope (no card data ever stored)
- Established India-focused gateway with good API and webhook support
- Supports refunds, partial refunds, and payment orders

## Provider abstraction

The `lib/payments/razorpay.ts` adapter exposes generic functions. The checkout and webhook handlers use this adapter, not Razorpay SDK directly in business logic, so the gateway can be replaced later.

---

# ADR-005: Webhook-first payment confirmation

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Orders are marked paid by webhook receipt (HMAC-verified), not browser callback.

## Rationale

Browser callbacks can be:
- Intercepted/modified
- Never received (user closes browser)
- Duplicated (browser retries)

The `/api/checkout/verify` endpoint handles UX (shows the user confirmation) but always fetches canonical payment status from Razorpay API. The webhook handler is the authoritative source.

---

# ADR-006: Money stored as integer paise

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

All monetary values stored as `BIGINT` in paise (smallest INR unit = 0.01 rupee).

## Rationale

Floating-point arithmetic (e.g., `0.1 + 0.2 ≠ 0.3`) causes incorrect tax and discount calculations. Integer paise is exact.

## Conventions

- Database: `BIGINT NOT NULL` (paise)
- Razorpay API: amounts in paise
- Display: `formatINR(paise)` function converts to `₹XXX` for display only
- Never perform calculations in rupees

---

# ADR-007: Private stories by default

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Stories default to `visibility = 'private'`. Owners must explicitly set `unlisted` or `public`.

## Rationale

Customers upload personal photos/memories. Privacy-first reduces risk of accidental exposure and aligns with DPDP Act obligations.

## Enforcement

- Database RLS policies enforce visibility at the data layer
- API routes re-check ownership for every story read/write
- Share tokens for unlisted stories are cryptographically random (unguessable)
- Scanner match alone is **not** authorization to view a story

---

# ADR-008: OpenCV.js browser + server-side verify

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Two-stage verification: OpenCV.js (WASM) in browser for UX speed, then server-side OpenCV for authoritative verification.

## Rationale

- Browser-only: too easy to spoof (send manipulated images)
- Server-only: poor UX (network latency for every frame)
- Two-stage: fast UX, secure verification

## Sprint 7 implementation note

Server-side OpenCV in Next.js/Vercel serverless has size limits. Architecture: Python microservice on Cloud Run for server verification, called via internal API.

---

# ADR-009: BullMQ + Redis for job queue

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Use BullMQ with Upstash Redis for background jobs (email, shipping, webhook replay, maintenance).

## Rationale

- Durable retries with exponential backoff
- Dead-letter queue for failed jobs
- Concurrency control per queue
- Transactional outbox pattern for critical post-commit jobs

## Caveat

Redis is used for job coordination only. Inventory authority remains in PostgreSQL.

---

# ADR-010: Per-item unique visual marker

**Date:** 2026-11-29  
**Status:** Accepted

## Decision

Each physical garment has a unique visual marker embedded in its artwork (QR code, micro-pattern, or similar) in addition to the design ORB descriptors.

## Rationale

ORB homography can match a design family (all "PRIME Classic Logo" shirts). It cannot reliably distinguish two identical shirts owned by different people. Only a per-item marker can do that.

## Implementation decision needed by owner

The marker design must be agreed with the DTF printer before Sprint 7. Options:
1. QR code integrated as part of the graphic
2. Micro-pattern variation in a fixed position
3. NFC tag under the hem label

This is a physical production decision, not purely a software one.
