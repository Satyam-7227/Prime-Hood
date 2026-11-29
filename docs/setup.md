# Developer Setup Guide

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | ≥ 22.14 | https://nodejs.org |
| pnpm | ≥ 9 | `npm install -g pnpm` |
| Git | Any | https://git-scm.com |
| Supabase CLI | Latest | `npm install -g supabase` |
| k6 | Latest | https://k6.io/docs/get-started/installation/ |

## 1. Clone & install

```bash
# 1. Install dependencies (currently scoped inside apps/web)
cd apps/web
pnpm install
```

## 2. Environment variables

```bash
cp apps/web/.env.example apps/web/.env.local
# Edit .env.local with your credentials (see Section 0 of master plan)
```

> ⚠️ Never commit `.env.local` or any file with real secrets.

## 3. Local Supabase (optional — or use hosted)

```bash
# Start local Supabase (Docker required)
supabase start

# Apply migrations
supabase db push

# Seed test data
supabase db seed

# Check local URL and anon key
supabase status
```

Update `.env.local` with the local URLs from `supabase status`.

## 4. Run the development server

```bash
cd apps/web
pnpm dev
# Open http://localhost:3000
```

## 5. Run tests

```bash
cd apps/web

# Unit & integration tests
pnpm test:run

# Watch mode (development)
pnpm test

# E2E (install browsers once with: pnpm exec playwright install chromium)
pnpm test:e2e

# Load tests (requires k6 installed)
k6 run tests/load/inventory-concurrency.js \
  --env BASE_URL=http://localhost:3000
```

## 6. Database migrations

```bash
# Create a new migration
supabase migration new <migration-name>

# Apply to local DB
supabase db push

# Apply to staging/production (via Supabase CLI + project ref)
supabase db push --project-ref your-project-ref
```

## 7. Build for production

```bash
pnpm build
```

## Directory reference

| Path | Purpose |
|------|---------|
| `apps/web/app/` | Next.js App Router pages |
| `apps/web/lib/` | Server-side service layer |
| `apps/web/components/` | React UI components |
| `apps/web/tests/` | Unit, integration, E2E tests |
| `supabase/migrations/` | Versioned PostgreSQL migrations |
| `supabase/seed.sql` | Development seed data |
| `tests/load/` | k6 load test scripts |
| `docs/adr/` | Architecture Decision Records |
| `docs/runbooks/` | Operational runbooks |

## Important rules for contributors

1. **Never commit secrets** — use `.env.local` and Vercel env vars
2. **Never trust the browser** — all prices, stock, discounts verified server-side
3. **Money in paise** — always integers, never floating-point rupees
4. **Write tests** — no PR merged without tests for new features
5. **Write audit logs** — all admin actions must call `writeAuditLog()`
6. **Follow RLS** — every new table must have RLS enabled with explicit policies
