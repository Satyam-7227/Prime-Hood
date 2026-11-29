# Changelog

All notable changes to PRIME.HOOD will be documented here.

Format: [Semantic Versioning](https://semver.org/)
Dates: YYYY-MM-DD (UTC)

---

## [Unreleased] — Sprint 0 & Sprint 1: Foundation

### Added
- Monorepo structure with pnpm workspaces (`apps/web`, `packages/*`, `supabase/`, `tests/`, `docs/`)
- Next.js 16.4.6 App Router + TypeScript + Tailwind CSS v4 (`@tailwindcss/turbopack`) application scaffold
- ESLint (`eslint-config-next`), Vitest (jsdom), Playwright E2E config, and k6 load test scripts
- GitHub Actions CI workflow (secret-scan, lint, type-check, unit tests, audit, build)
- `.env.example` template with Upstash REST + Redis TCP, Supabase, Razorpay, Shiprocket, Resend, Sentry, MSG91 variables
- Full Supabase PostgreSQL schema migrations (`001_extensions_and_enums.sql` through `008_atomic_inventory_functions.sql`) + `seed.sql` + `config.toml`
- Row-Level Security (RLS) policies on all customer-accessible tables, including `get_story_by_share_token()` safe lookup for unlisted stories
- Auth flows: `/login`, `/register`, `/reset-password`, `/auth/callback`, `/api/auth/logout`, `/account/security` (password change + TOTP MFA enroll/verify)
- Next.js 16 `proxy.ts` session refresh, fail-closed auth protection for `/account/*` & `/admin/*`, and Upstash rate limiters
- Server-side RBAC (`lib/auth/rbac.ts`) for 8 roles + mandatory AAL2 MFA gate for `owner`, `admin`, and `finance` in `app/admin/_lib/require-admin.ts`
- Immutable INSERT-only audit logging (`lib/audit/logger.ts`, `audit_logs` table) and `/admin/audit` owner view
- Server-authoritative adapters for Razorpay (`lib/payments/razorpay.ts`), Shiprocket (`lib/shipping/shiprocket.ts`), atomic inventory (`lib/inventory/reservation.ts`), Resend email templates (`lib/email/templates.ts`), and lazy BullMQ queues (`lib/jobs/queues.ts`)
- Unit tests (`31/31` passing): money/GST/discount utils, Razorpay payment & webhook HMAC verification, inventory rules, and RBAC permissions
- Architecture Decision Records (`docs/adr/ADRs.md`) and Operational Runbooks (`docs/runbooks/operational-runbooks.md`)
