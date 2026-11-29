# PRIME.HOOD

India-focused clothing e-commerce platform with **SCAN YOUR STORY** — a production Next.js App Router + Supabase + Razorpay + Shiprocket architecture.

## Stack

- **Frontend / Server**: Next.js 16 App Router + TypeScript
- **UI**: Tailwind CSS v4 (`@tailwindcss/turbopack`) + Lucide icons
- **Database**: PostgreSQL via Supabase (RLS enforced, atomic `SELECT ... FOR UPDATE` inventory RPCs)
- **Auth**: Supabase Auth (email verification, password reset, TOTP MFA enforced for privileged staff)
- **Cache / Rate Limits / Queue**: Upstash Redis (`@upstash/redis` + `@upstash/ratelimit`) + BullMQ
- **Payments**: Razorpay (India — UPI, cards, netbanking; server-side signature & canonical API verification)
- **Shipping**: Shiprocket API + manual fallback
- **Scanner**: OpenCV.js (browser) + OpenCV (server verification) — scheduled Sprint 7
- **Email**: Resend
- **Monitoring**: Sentry + uptime monitoring

## Development Setup

> **Prerequisites**: Node.js >= 22.14, pnpm >= 9

```bash
# 1. Install dependencies (currently scoped inside apps/web)
cd apps/web
pnpm install

# 2. Copy env template (never commit real values)
cp .env.example .env.local

# 3. Populate credentials in apps/web/.env.local (see docs/PRIME_HOOD_MASTER_PLAN.md Section 0)

# 4. Run database migrations (from repo root)
supabase db push

# 5. Start dev server (from apps/web)
pnpm dev
```

## Project Structure

```text
primhood/
├── apps/web/           # Next.js 16 application
├── packages/           # Shared packages workspace
├── supabase/           # DB migrations (001..008), config & seed
├── tests/              # k6 load tests (E2E & unit inside apps/web/tests)
└── docs/               # Master plan, ADRs, setup guide & runbooks
```

## Sprints

| Sprint | Status | Scope |
|--------|--------|-------|
| 0 — Discovery & Scaffold | ✅ Complete | Monorepo, Next.js 16 + TS + Tailwind v4, Vitest, Playwright, CI, env template, ADRs |
| 1 — Foundation & Auth | ✅ Code Complete (needs live DB/env smoke) | Migrations `001`–`008` + RLS, seed, `proxy.ts`, Auth + TOTP MFA, RBAC, audit logs, adapters |
| 2 — Catalogue | ⬜ Next | Product/variant/media admin CRUD, search (`pg_trgm`), filters, SEO, sitemap |
| 3 — Accounts | ⬜ Pending | Self-service profile/address CRUD, order history actions, wishlist |
| 4 — Cart & Inventory | ⬜ Pending | Interactive cart UI, coupon engine, expiry worker, Realtime stock, k6 concurrency |
| 5 — Checkout & Payments | ⬜ Pending | Checkout UI, Razorpay SDK, full webhook lifecycle, reconciliation, refunds |
| 6 — Orders & Fulfilment | ⬜ Pending | Shiprocket dispatch, labels, tracking sync, NDR, returns/exchanges |
| 7 — SCAN YOUR STORY | ⬜ Pending | Design registry, OpenCV.js + server ORB verify, per-item marker, story editor |
| 8 — Operations | ⬜ Pending | Resend/MSG91 workers, reports, Sentry tuning, backup restore drill |
| 9 — Launch Hardening | ⬜ Pending | Pen test fixes, load tests, legal sign-off, WCAG AA, production cutover |

## Important Rules

- **Never** trust browser-submitted prices, totals, or stock counts.
- **Never** store card numbers, CVV, or UPI PINs.
- **Never** mark orders paid based only on a browser callback.
- **Never** expose private or unlisted story media without server-verified authorization.
- All privileged writes must be enforced server-side and recorded in `audit_logs`.

See [docs/PRIME_HOOD_MASTER_PLAN.md](docs/PRIME_HOOD_MASTER_PLAN.md) for the full architecture, threat model, credentials checklist, and sprint plan.
