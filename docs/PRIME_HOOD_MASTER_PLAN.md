# PRIME.HOOD — Master Plan & Architecture Document

> **Status:** Sprint 0 / Sprint 1 — Foundation Phase  
> **Last updated:** 29 November 2026  
> **Principal:** Architect + Senior Engineer + Security + QA

---

## 0. Upfront Credential & Manual-Action Checklist

> [!IMPORTANT]
> **Read this section first.** Every item below must be completed by YOU (the owner) before the agent can build end-to-end. The agent will never ask you to paste secrets into chat. Add all secrets to your hosting provider's encrypted environment manager.

### 0-A. Accounts to create (do these first)

| # | Service | Action | URL |
|---|---------|---------|-----|
| 1 | **Supabase** | Create a new project (region: `ap-south-1` Mumbai) | https://supabase.com |
| 2 | **Upstash** | Create a Redis database (region: `ap-south-1`) | https://upstash.com |
| 3 | **Razorpay** | Create merchant account; complete KYC; enable **Test Mode** | https://razorpay.com |
| 4 | **Shiprocket** | Create account; note API credentials | https://shiprocket.in |
| 5 | **Resend** | Create account; verify sending domain | https://resend.com |
| 6 | **Vercel** | Create team account; link GitHub org | https://vercel.com |
| 7 | **Sentry** | Create a Next.js project | https://sentry.io |
| 8 | **GitHub** | Create a private repo named `primhood` | https://github.com |
| 9 | **MSG91** (optional) | Create account for OTP/SMS (India) | https://msg91.com |

### 0-B. Environment Variables to set in Vercel (Staging + Production — keep them separate)

Add these to **Vercel → Project → Settings → Environment Variables**. Never put real values in `.env` committed to Git.

```
# ── App ──────────────────────────────────────────────
NEXT_PUBLIC_APP_URL=https://staging.primhood.in   # swap for prod

# ── Supabase ─────────────────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=                         # Project Settings → API
NEXT_PUBLIC_SUPABASE_ANON_KEY=                    # Project Settings → API
SUPABASE_SERVICE_ROLE_KEY=                        # Project Settings → API  ← server only!
SUPABASE_DB_URL=                                  # Project Settings → Database → Connection string (transaction pooler)

# ── Redis (Upstash) ───────────────────────────────────
UPSTASH_REDIS_REST_URL=                           # Upstash console → REST API → URL (https://...)
UPSTASH_REDIS_REST_TOKEN=                         # Upstash console → REST API → Token
REDIS_URL=                                        # Upstash console → Connect → Node.js (rediss://... for BullMQ)

# ── Razorpay ─────────────────────────────────────────  ← server only!
RAZORPAY_KEY_ID=                                  # Razorpay Dashboard → Settings → API Keys
RAZORPAY_KEY_SECRET=                              # same location
RAZORPAY_WEBHOOK_SECRET=                          # Razorpay Dashboard → Webhooks → Secret

# ── Shiprocket ───────────────────────────────────────  ← server only!
SHIPROCKET_EMAIL=
SHIPROCKET_PASSWORD=

# ── Email ────────────────────────────────────────────  ← server only!
RESEND_API_KEY=                                   # Resend Dashboard → API Keys

# ── Observability ────────────────────────────────────
SENTRY_DSN=                                       # Sentry Project → Settings → DSN
SENTRY_AUTH_TOKEN=                                # Sentry → Settings → Auth Tokens (for source maps)

# ── Storage ──────────────────────────────────────────
STORAGE_BUCKET_PUBLIC=product-assets
STORAGE_BUCKET_PRIVATE=customer-memories

# ── SMS / WhatsApp (optional) ────────────────────────
MSG91_API_KEY=
MSG91_SENDER_ID=
MSG91_TEMPLATE_OTP=
```

### 0-C. Manual actions inside each provider

| Provider | Action required by owner |
|----------|--------------------------|
| **Supabase** | Create two Storage buckets: `product-assets` (public) and `customer-memories` (private). Enable Realtime for `inventory_balances` table (after migrations). Enable PITR (Point-in-Time Recovery) on the database. |
| **Supabase Auth** | Enable Email provider. Set redirect URL to `https://staging.primhood.in/auth/callback`. Add a custom SMTP (Resend SMTP bridge) so emails come from your domain. |
| **Razorpay** | Register webhook URL: `https://staging.primhood.in/api/webhooks/razorpay`. Select events: `payment.captured`, `payment.failed`, `payment.authorized`, `order.paid`, `refund.created`, `refund.failed`. Note webhook secret. Enable **Test Mode** until launch gates pass. |
| **Shiprocket** | Generate API token from dashboard. Whitelist your server IP if required by account plan. |
| **Vercel** | Set environment variables separately for `Preview` (staging) and `Production`. Never share staging secrets with production. Connect GitHub repo. |
| **Domain** | Point `staging.primhood.in` and `www.primhood.in` to Vercel. Configure `primhood.in` for your Resend sending domain (add DNS TXT/MX records). |
| **Sentry** | In Sentry project: set release tracking, enable performance monitoring. |
| **Admin MFA** | After first deployment: every staff account with role `owner`, `admin`, `finance` **must** enable TOTP/MFA inside the admin panel before accessing production. This is enforced at the server layer. |

### 0-D. What you DO NOT need to provide now

The agent will scaffold code, migrations, CI config, and test suites that work with the above variables. The only thing needed from you is to **create the accounts** and **paste the values into Vercel env vars**. No secrets in chat.

---

## 1. Requirements Checklist

### 1.1 Storefront / Public

- [ ] Home page — hero, drops, collections, best sellers, USP, reviews, newsletter, footer
- [ ] Collections page `/collections/[slug]` — grid, filters, sort, pagination, stock-aware
- [ ] Product detail `/products/[slug]` — images/video, variants, size guide, stock, cart, wishlist, reviews
- [ ] Search `/search` — typo-tolerant, filters, empty state
- [ ] Cart — line items, variant details, qty, coupon, shipping/tax estimate, checkout CTA
- [ ] Checkout — address, delivery, server-calculated total, payment, terms
- [ ] Contact & all policy pages
- [ ] Scan page `/scan` — camera, framing, status, retry, privacy notice
- [ ] Public story page `/stories/[public-token]` — public only
- [ ] Size guide, delivery estimate, returns info on product pages

### 1.2 Customer Accounts

- [ ] Email/phone registration + verification
- [ ] Login, password reset, secure sessions, optional social login
- [ ] Profile, multiple addresses, default address
- [ ] Order history, order detail, invoice download
- [ ] Returns & refund request flow
- [ ] Wishlist, saved sizes
- [ ] Story dashboard — private story management, media upload, share/revoke

### 1.3 Commerce Engine

- [ ] Products, variants, SKU management
- [ ] Pricing (paise), compare-at price, sale pricing
- [ ] Coupon codes — fixed, percentage, minimum order, usage limits
- [ ] Tax calculation (GST) server-side
- [ ] Inventory — on_hand, reserved, safety_stock, ATS
- [ ] Atomic inventory reservations (PostgreSQL transactions)
- [ ] Reservation expiry & release worker
- [ ] Order lifecycle state machine
- [ ] Payment reconciliation (daily job)
- [ ] Refunds — full and partial

### 1.4 Admin Panel

- [ ] Dashboard — KPI overview, alerts
- [ ] Product management — CRUD, media, variants, SEO
- [ ] Inventory management — receive, adjust, ledger, low-stock
- [ ] Order management — search, filter, timeline, fulfil, cancel, return
- [ ] Customer management — profiles, notes, status
- [ ] Promotions — coupons, automatic discounts
- [ ] Stories & scanner — registry, item IDs, moderation, diagnostics
- [ ] Staff & permissions — invite, assign roles, MFA enforcement, audit log
- [ ] Reports — sales, tax, shipping, inventory, payment reconciliation
- [ ] Settings — brand, taxes, shipping, emails, policies, maintenance mode
- [ ] Role-based access: owner, admin, inventory, fulfilment, support, finance, content, analyst
- [ ] Mandatory MFA for privileged roles
- [ ] Audit log for all admin actions

### 1.5 Payments (Razorpay)

- [ ] Server-side Razorpay order creation
- [ ] Browser Razorpay Checkout SDK integration
- [ ] Server-side signature verification
- [ ] Webhook inbox — raw body, HMAC verify, deduplication
- [ ] Idempotent order/payment state transitions
- [ ] Handle: success, failure, pending, closed checkout, delayed webhook, duplicate webhook, out-of-order events
- [ ] Refund flow — server-side, idempotent, track refund state
- [ ] Daily reconciliation job

### 1.6 Shipping (Shiprocket)

- [ ] Pincode serviceability check
- [ ] Courier options listing
- [ ] Shipment creation after confirmed order
- [ ] AWB, label, packing slip
- [ ] Tracking webhook + polling fallback
- [ ] NDR handling
- [ ] Cancellation (before dispatch)
- [ ] Returns / reverse pickup
- [ ] Manual shipment fallback

### 1.7 SCAN YOUR STORY

- [ ] Design registry (admin uploads canonical artwork)
- [ ] Browser-side OpenCV.js candidate matching
- [ ] Server-side OpenCV verification
- [ ] Confidence thresholds (calibrated on real DTF prints)
- [ ] Unique per-item visual marker/signature
- [ ] Story editor — text, image, voice, video upload
- [ ] Private-by-default; share token (public/unlisted/private)
- [ ] Revoke share, delete media
- [ ] Ownership claim and transfer (verified)
- [ ] Fail-safe: low confidence → retry, never wrong owner
- [ ] Admin moderation / reporting
- [ ] No facial recognition

### 1.8 Security

- [ ] HTTPS everywhere, HSTS, secure cookies, CSP, secure headers
- [ ] CSRF protection on all cookie-authenticated mutations
- [ ] Input validation (Zod) — client + server
- [ ] Parameterized queries / Supabase RLS
- [ ] Rate limits on: login, OTP, coupon, scanner, claim, checkout, contact
- [ ] Admin RBAC + MFA
- [ ] RLS tests for anon/user/other-user/admin
- [ ] IDOR tests
- [ ] Secret scanning in CI
- [ ] Signed upload URLs, private storage buckets
- [ ] Dependency scanning / audit in CI
- [ ] Audit log

### 1.9 Operations / Reliability

- [ ] Structured logs with correlation IDs
- [ ] Sentry error tracking + uptime monitoring
- [ ] Webhook outbox pattern — persist before ACK
- [ ] Background job queue (BullMQ + Redis)
- [ ] Dead-letter queue + alerts
- [ ] Daily payment/order reconciliation
- [ ] Automated DB backups + PITR
- [ ] Tested restore procedure
- [ ] CI/CD — staging vs production separated
- [ ] Incident runbooks
- [ ] Operational dashboards

### 1.10 Testing

- [ ] Vitest unit + integration tests
- [ ] Playwright E2E (checkout, payments sandbox, scanner, admin)
- [ ] k6 load tests (catalogue, checkout, scanner, admin)
- [ ] Concurrency test — last-unit reservation (no oversell)
- [ ] Payment scenario matrix (all 10 scenarios)
- [ ] Security/RLS test suite
- [ ] Scanner accuracy test (real fabric dataset)
- [ ] Backup restore drill

---

## 2. Architecture Overview

```mermaid
flowchart TD
    subgraph Browser["Customer / Staff Browser (Untrusted)"]
        A[Next.js React App]
        B[OpenCV.js Scanner]
        C[Razorpay Checkout SDK]
    end

    subgraph NextJS["Next.js App Router — Trusted Server Layer"]
        D[Server Components / RSC]
        E[Route Handlers / API]
        F[Catalog & Pricing Service]
        G[Cart & Reservation Service]
        H[Checkout & Order Service]
        I[Payment Adapter — Razorpay]
        J[Shipping Adapter — Shiprocket]
        K[Story & Media Auth Service]
        L[Admin RBAC & Audit Service]
        M[Scanner Verification API]
        N[Background Jobs — BullMQ]
    end

    subgraph Data["Data Layer"]
        O[(PostgreSQL — Supabase)]
        P[(Redis — Upstash)]
        Q[Object Storage — Supabase]
    end

    subgraph External["External Providers"]
        R[Razorpay]
        S[Shiprocket]
        T[Resend Email]
        U[Sentry]
    end

    Browser -->|HTTPS authenticated requests| NextJS
    NextJS --> O
    NextJS --> P
    NextJS --> Q
    NextJS --> External
    R -->|Webhooks — HMAC verified| E
    S -->|Webhooks + polling| E
```

> [!NOTE]
> The browser is **untrusted**. All prices, stock, discounts, payment verification, ownership, and admin writes are enforced server-side. The browser only renders what the server authorizes.

---

## 3. Threat Model

| Threat | Vector | Mitigation |
|--------|--------|-----------|
| Price tampering | Browser submits lower price | Server reloads authoritative price at checkout; never trusts browser total |
| Inventory race / oversell | Concurrent buy of last unit | PostgreSQL `SELECT ... FOR UPDATE` + atomic `UPDATE ... WHERE ATS >= qty` |
| Payment fraud | Fake "paid" callback | Server verifies Razorpay signature + fetches canonical payment status; webhook HMAC required |
| Webhook replay | Duplicate payment event | `payment_events.provider_event_id` UNIQUE; idempotent state machine |
| IDOR — order access | Enumerate order IDs | RLS: orders visible only to owning `user_id`; server checks ownership |
| IDOR — private story | Guess story URL | Private stories require auth + ownership check; public uses unguessable token |
| Admin privilege escalation | Staff exploits endpoint | RBAC middleware on every admin route; `deny by default`; audit log |
| XSS / injection | Malicious product review | Zod validation + output escaping; CSP headers |
| CSRF | Cookie-auth mutation | `SameSite=Strict` + CSRF tokens on forms |
| Secret leakage | `.env` committed | Secret scan in CI; server-only vars never prefixed `NEXT_PUBLIC_` |
| Scanner spoofing | Photo of photo attack | Homography consistency + server-side ORB verification; unique per-item marker |
| Wrong story match | Two identical shirts | Per-item unique visual signature required for individual story lookup |
| Credential stuffing | Login brute force | Rate limit (Redis): 5 attempts/15 min per IP; account lockout after threshold |
| Upload abuse | Malicious file upload | Allowlisted MIME, size limits, randomized keys, private bucket, virus scan hook |
| Data breach — payment | Card data stored | Razorpay hosted checkout; zero card/CVV/UPI storage |
| Supply chain attack | Compromised npm package | `pnpm audit` in CI; pinned lockfile; Dependabot |

---

## 4. Database Entity Relationship Diagram

```mermaid
erDiagram
    users {
        uuid id PK
        uuid auth_user_id UK
        text name
        text email
        text phone
        text status
        timestamptz created_at
    }
    roles {
        uuid id PK
        text role UK
        jsonb permissions
    }
    user_roles {
        uuid user_id FK
        uuid role_id FK
        uuid assigned_by FK
        timestamptz assigned_at
    }
    addresses {
        uuid id PK
        uuid user_id FK
        text recipient
        text phone
        text line1
        text line2
        text city
        text state
        text postal_code
        boolean is_default
    }
    products {
        uuid id PK
        text name
        text slug UK
        text description
        text status
        text tax_category
        jsonb seo
        timestamptz created_at
    }
    product_variants {
        uuid id PK
        uuid product_id FK
        text sku UK
        text size
        text colour
        text fit
        bigint price_paise
        bigint compare_at_paise
        text barcode
        boolean active
    }
    inventory_balances {
        uuid variant_id FK
        uuid location_id FK
        int on_hand
        int reserved
        int safety_stock
        timestamptz updated_at
    }
    inventory_reservations {
        uuid id PK
        text reference UK
        uuid variant_id FK
        int quantity
        timestamptz expires_at
        text state
    }
    inventory_movements {
        uuid id PK
        uuid variant_id FK
        int delta
        text reason
        text reference
        uuid actor_id FK
        timestamptz created_at
    }
    carts {
        uuid id PK
        uuid user_id FK
        text session_id
        timestamptz updated_at
    }
    cart_items {
        uuid id PK
        uuid cart_id FK
        uuid variant_id FK
        int quantity
        bigint price_paise_snapshot
    }
    orders {
        uuid id PK
        text order_number UK
        uuid user_id FK
        jsonb address_snapshot
        bigint subtotal_paise
        bigint discount_paise
        bigint shipping_paise
        bigint tax_paise
        bigint total_paise
        text status
        timestamptz created_at
    }
    order_items {
        uuid id PK
        uuid order_id FK
        uuid variant_id FK
        text sku_snapshot
        jsonb item_snapshot
        int quantity
        bigint unit_price_paise
        bigint tax_paise
    }
    payments {
        uuid id PK
        uuid order_id FK
        text provider
        text provider_order_id
        text provider_payment_id
        bigint amount_paise
        text status
        text method
        timestamptz verified_at
    }
    payment_events {
        uuid id PK
        text provider_event_id UK
        uuid payment_id FK
        jsonb raw_payload
        boolean signature_valid
        text processing_state
        timestamptz received_at
    }
    refunds {
        uuid id PK
        uuid payment_id FK
        bigint amount_paise
        text reason
        text provider_refund_id
        text status
        text idempotency_key UK
        timestamptz created_at
    }
    shipments {
        uuid id PK
        uuid order_id FK
        text provider
        text awb
        text courier
        text label_url
        text status
        timestamptz shipped_at
        timestamptz delivered_at
    }
    returns {
        uuid id PK
        uuid order_item_id FK
        text reason
        text evidence_keys
        int quantity
        text state
        uuid refund_id FK
    }
    coupons {
        uuid id PK
        text code UK
        text discount_type
        bigint discount_value
        int usage_limit
        int per_customer_limit
        timestamptz valid_from
        timestamptz valid_to
        boolean active
    }
    designs {
        uuid id PK
        text design_ref
        text recognition_method
        text descriptor_version
        boolean active
    }
    physical_items {
        uuid id PK
        uuid design_id FK
        text visual_signature_id UK
        uuid owner_id FK
        text claim_status
        uuid order_item_id FK
    }
    stories {
        uuid id PK
        uuid physical_item_id FK
        uuid owner_id FK
        text visibility
        text content
        text media_keys
        text share_token UK
        boolean deleted
    }
    audit_logs {
        uuid id PK
        uuid actor_id FK
        text role
        text action
        text entity
        uuid entity_id
        jsonb before_summary
        jsonb after_summary
        text ip
        timestamptz created_at
    }

    users ||--o{ user_roles : has
    roles ||--o{ user_roles : defines
    users ||--o{ addresses : owns
    users ||--o{ orders : places
    users ||--o{ carts : has
    carts ||--o{ cart_items : contains
    cart_items }o--|| product_variants : references
    orders ||--o{ order_items : contains
    order_items }o--|| product_variants : records
    orders ||--o{ payments : paid_via
    payments ||--o{ payment_events : receives
    payments ||--o{ refunds : refunded_via
    orders ||--o{ shipments : shipped_via
    order_items ||--o{ returns : returned_via
    returns }o--o| refunds : resolved_by
    products ||--o{ product_variants : has
    product_variants ||--|| inventory_balances : tracked_in
    product_variants ||--o{ inventory_reservations : reserved_in
    product_variants ||--o{ inventory_movements : moved_in
    designs ||--o{ physical_items : instances
    physical_items ||--o| stories : has_story
    users ||--o{ stories : owns
```

---

## 5. Route Map

### Public Routes

| Route | Type | Auth | Notes |
|-------|------|------|-------|
| `/` | RSC | None | Hero, collections, featured |
| `/collections/[slug]` | RSC | None | Grid + filters + sort |
| `/products/[slug]` | RSC | None | PDP + variants + reviews |
| `/search` | RSC+Client | None | Typo-tolerant |
| `/cart` | Client | None | Guest + logged-in cart |
| `/checkout` | Client | Optional | Guest checkout supported |
| `/scan` | Client | None | Camera + OpenCV.js |
| `/stories/[public-token]` | RSC | None | Only if visibility=public |
| `/policies/*` | RSC | None | Static-ish |

### Auth Routes

| Route | Type | Notes |
|-------|------|-------|
| `/auth/login` | Client | Supabase Auth |
| `/auth/register` | Client | Email verification |
| `/auth/callback` | Server | OAuth/email redirect handler |
| `/auth/reset-password` | Client | |

### Customer Account Routes (require auth)

| Route | Notes |
|-------|-------|
| `/account/profile` | Edit name, email, phone |
| `/account/addresses` | CRUD addresses |
| `/account/orders` | Order history |
| `/account/orders/[number]` | Detail, tracking, cancel, return |
| `/account/wishlist` | |
| `/account/stories` | Story dashboard |

### Admin Routes (RBAC protected, no public indexing)

| Route | Min Role |
|-------|----------|
| `/admin` | admin |
| `/admin/products` | content |
| `/admin/inventory` | inventory |
| `/admin/orders` | fulfilment |
| `/admin/customers` | support |
| `/admin/promotions` | admin |
| `/admin/stories` | content |
| `/admin/staff` | admin |
| `/admin/reports` | analyst |
| `/admin/settings` | owner |
| `/admin/audit` | owner |

### API Routes (server)

| Route | Purpose |
|-------|---------|
| `POST /api/cart/add` | Add item to cart (server validates stock/price) |
| `POST /api/checkout/begin` | Reserve stock, create Razorpay order |
| `POST /api/checkout/verify` | Verify Razorpay signature, confirm order |
| `POST /api/webhooks/razorpay` | Razorpay webhook (raw body, HMAC verify) |
| `POST /api/webhooks/shiprocket` | Shiprocket tracking webhook |
| `POST /api/scanner/verify` | Server-side ORB verification |
| `POST /api/stories/[id]/upload` | Signed URL for private media |
| `GET  /api/stories/[id]` | Story data (auth + ownership enforced) |
| `GET  /api/inventory/[variantId]` | Live ATS for PDP |

---

## 6. Provider Integration Plan

### 6.1 Razorpay

| Step | Implementation |
|------|---------------|
| Order creation | `POST /v1/orders` server-side with `amount` (paise), `currency: INR`, `receipt`, `notes` |
| Checkout | Load `https://checkout.razorpay.com/v1/checkout.js` on client; never hardcode secret |
| Signature verify | `HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, KEY_SECRET)` |
| Webhook | Verify `x-razorpay-signature` header; raw body required |
| Refund | `POST /v1/payments/{id}/refund` with idempotency key |
| Test → Prod | Swap `RAZORPAY_KEY_ID`/`SECRET` env vars only; no code change |

### 6.2 Shiprocket

| Step | Implementation |
|------|---------------|
| Auth | `POST /v1/external/auth/login` → JWT (refresh before expiry, cached in Redis) |
| Serviceability | `GET /v1/external/courier/serviceability` |
| Order create | `POST /v1/external/orders/create/adhoc` |
| Shipment create | `POST /v1/external/shipments/create/forward-shipment` |
| Label | `GET /v1/external/courier/generate/label` |
| Tracking | `GET /v1/external/courier/track/shipment/{awb}` |
| Cancel | `POST /v1/external/orders/cancel` |
| Return | `POST /v1/external/orders/return` |
| Manual fallback | Admin can enter AWB and courier manually; tracking via manual entry |

### 6.3 Supabase

| Feature | Usage |
|---------|-------|
| PostgreSQL | All relational data; migrations via Supabase CLI |
| Supabase Auth | Email + social; MFA enforced server-side for admin |
| RLS | Every customer-accessible table; deny-by-default policy |
| Storage | `product-assets` (public CDN) + `customer-memories` (private, signed URLs) |
| Realtime | `inventory_balances` channel for live stock UI |

### 6.4 OpenCV (Scanner)

| Phase | Detail |
|-------|--------|
| Browser | `opencv.js` WASM; ORB keypoint detection on camera frames; homography check |
| Server | Node.js `opencv4nodejs` or Python sidecar; re-verify candidate match |
| Accuracy gate | Calibrate thresholds on ≥50 real DTF-printed shirt photos (various angles, lighting, folds, post-wash); measure FAR/FRR before launch |
| Item identity | Unique QR/marker embedded in artwork; validated after printing |

---

## 7. Risk Register

| Risk | Severity | Likelihood | Mitigation |
|------|----------|------------|-----------|
| Payment webhook arrives before browser callback | High | High | Idempotent state machine; order confirmed by webhook alone |
| Oversell under high concurrency | Critical | Medium | PostgreSQL row lock; ATS conditional update; test with k6 |
| Shiprocket API change breaks shipping | High | Medium | Provider abstraction layer; manual fallback always available |
| Scanner false match (wrong owner sees story) | Critical | Low | Per-item marker; server-side verification; conservative threshold |
| Supabase free-tier limits in production | High | Medium | Upgrade to Pro before launch; set budget alerts |
| GST/tax mis-calculation | High | Medium | CA review; test all tax categories; daily reconciliation |
| `NEXT_PUBLIC_` secret leakage | Critical | Low | CI secret scan; strict naming convention |
| Redis eviction causes lost reservation | High | Low | Redis is coordination only; PostgreSQL is authoritative |
| OpenCV.js WASM bundle size > 8MB | Medium | High | Lazy-load scanner page only; use lite ORB build |
| Customer uploads GDPR/DPDP personal data | Medium | High | Privacy notice + consent; deletion workflow; signed URLs |

---

## 8. Sprint Plan

| Sprint | Scope | Exit Gate |
|--------|-------|-----------|
| **0 — Discovery** | Repo scaffold, Next.js+TS+Tailwind+shadcn, ESLint+Prettier, Vitest, Playwright, CI workflow, env template, Supabase project init, first migration (extensions + enums), README | App deploys to Vercel staging; `pnpm test` passes; migration pipeline works |
| **1 — Foundation** | Complete data model migrations, RLS policies, seed script, Supabase Auth setup, session middleware, RBAC framework, audit log table, rate-limit middleware (Redis), security headers, `CHANGELOG.md`, ADR template | All RLS tests pass; auth flow works E2E; admin MFA enforced; no secrets in code |
| **2 — Catalogue** | Product/variant/SKU/media admin CRUD, collection management, public listing + detail pages, image optimization, search (Postgres full-text initially), filters, SEO, sitemap | Admin can publish a product; customer can browse accurate variants with live stock |
| **3 — Accounts** | Customer registration/login/reset, address management, order history UI, wishlist, saved sizes, story dashboard scaffold | Customer and staff permissions pass RLS test suite |
| **4 — Cart & Inventory** | Cart (guest + auth), coupon validation, atomic reservation, expiry worker, live stock Realtime, concurrent last-unit test | k6 concurrency test passes without oversell; reservation expiry releases exactly once |
| **5 — Checkout & Payments** | Checkout flow, Razorpay integration, webhook inbox, reconciliation job, refunds, all 10 payment scenarios | Sandbox payment success/failure/refund/duplicate-webhook tests pass |
| **6 — Orders & Fulfilment** | Order state machine, invoice PDF, Shiprocket integration, label/tracking, NDR, cancellation, returns/exchanges | End-to-end order delivered and return tested in staging |
| **7 — SCAN YOUR STORY** | Design registry, OpenCV.js scanner, server verify, item identity, story editor, media upload, privacy controls, ownership transfer | Real printed T-shirt scan meets agreed FAR/FRR on test dataset |
| **8 — Operations** | Email (Resend), SMS (MSG91), analytics, reports, monitoring (Sentry), operational alerts, dead-letter queue, audit dashboards, backup/restore drill | Operational runbooks validated; restore tested |
| **9 — Launch Hardening** | Pen test findings resolved, load test passed, legal/policy review, accessibility (WCAG 2.1 AA), SEO final, production DNS, production secrets, launch checklist | Formal launch checklist signed off; no unresolved High/Critical findings |

---

## 9. Repository Structure (Sprint 0 Target)

```
primhood/
├── apps/
│   └── web/                        # Next.js App Router
│       ├── app/
│       │   ├── (store)/            # Public storefront route group
│       │   ├── (auth)/             # Auth pages
│       │   ├── account/            # Customer account (protected)
│       │   ├── admin/              # Admin panel (RBAC)
│       │   ├── api/                # Route handlers
│       │   │   ├── cart/
│       │   │   ├── checkout/
│       │   │   ├── webhooks/
│       │   │   │   ├── razorpay/
│       │   │   │   └── shiprocket/
│       │   │   ├── scanner/
│       │   │   └── stories/
│       │   └── layout.tsx
│       ├── components/
│       │   ├── ui/                 # shadcn/ui components
│       │   ├── store/              # Storefront components
│       │   ├── account/
│       │   ├── admin/
│       │   └── scanner/
│       ├── lib/
│       │   ├── supabase/           # Client, server, middleware helpers
│       │   ├── payments/           # Razorpay adapter
│       │   ├── shipping/           # Shiprocket adapter
│       │   ├── inventory/          # Reservation service
│       │   ├── orders/             # Order state machine
│       │   ├── auth/               # RBAC, session, MFA
│       │   ├── redis/              # Upstash client, rate limiter
│       │   ├── jobs/               # BullMQ queues
│       │   ├── email/              # Resend templates
│       │   ├── scanner/            # OpenCV server verification
│       │   └── audit/              # Audit log helper
│       ├── middleware.ts            # Auth + rate limit + security headers
│       └── ...config files
├── packages/
│   ├── db/                         # Shared types from DB schema
│   └── ui/                         # Shared UI primitives (optional)
├── supabase/
│   ├── migrations/                 # Versioned SQL migrations
│   ├── seed.sql
│   └── config.toml
├── tests/
│   ├── unit/                       # Vitest
│   ├── e2e/                        # Playwright
│   └── load/                       # k6 scripts
├── docs/
│   ├── adr/                        # Architecture Decision Records
│   ├── runbooks/
│   └── setup.md
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy-staging.yml
├── .env.example                    # Template only — no real values
├── CHANGELOG.md
└── pnpm-workspace.yaml
```

---

## 10. Architecture Decision Records (seed)

| ADR | Decision | Rationale |
|-----|----------|-----------|
| ADR-001 | Monorepo with pnpm workspaces | Single CI, shared types, easier refactor vs premature microservices |
| ADR-002 | Supabase (managed Postgres + Auth + Storage + Realtime) | Fastest path to production-grade managed infra for small team; can migrate to self-hosted later |
| ADR-003 | PostgreSQL row-locking for inventory, not Redis-only | Redis can evict; Postgres provides durability and ACID for stock |
| ADR-004 | Razorpay for payments (India) | Widest UPI/card/netbanking coverage for Indian customers; hosted checkout = no PCI scope |
| ADR-005 | Webhook-first payment confirmation | Browser callback is unreliable; webhook (HMAC verified) is authoritative |
| ADR-006 | Money stored as integer paise | Avoids floating-point rounding errors in tax/discount calculations |
| ADR-007 | Private stories default | Ownership and privacy are non-negotiable per spec; opt-in sharing |
| ADR-008 | OpenCV.js browser + server-side verify | Defense-in-depth: browser for UX speed, server for authoritative match |
| ADR-009 | BullMQ + Redis for job queue | Durable retries, dead-letter, concurrency control; Postgres outbox for critical post-commit tasks |
| ADR-010 | Per-item unique visual marker | Artwork recognition alone cannot distinguish two identical shirts; unique marker is required for private story lookup |

---

## 11. Known Gaps / Risks to Resolve Before Sprint 7

1. **Scanner accuracy dataset** — You must photograph real DTF-printed shirts (≥50 samples: different phones, angles, folds, lighting, post-wash). The agent will build the pipeline; you provide the test data.
2. **Unique marker design** — A unique per-item marker must be embedded in each print. This is a physical production decision. Discuss with your DTF printer. Options: QR code integrated into design, micro-pattern variation, or NFC tag.
3. **Shiprocket account tier** — API access level depends on your Shiprocket plan. Confirm reverse pickup / returns API availability with your account manager.
4. **GST HSN codes** — Your CA must confirm HSN code and applicable GST rate for each product category. The system will implement the tax engine; you provide the rates.
5. **COD (Cash on Delivery)** — Spec mentions optional COD. This requires Razorpay COD product or Shiprocket COD. Confirm if you want this in launch scope.
6. **Social login** — Spec says optional. Supabase supports Google/GitHub. Confirm if needed for Sprint 3.
7. **OpenCV server runtime** — Server-side OpenCV in Next.js/Vercel requires either a Python sidecar or `opencv4nodejs`. Vercel serverless has size limits. Architecture: Python microservice on Cloud Run for server verification. This will be scaffolded in Sprint 7.

---

- **30 Nov / Sprint 0 + Sprint 1:** Foundation completed — Next.js 16.4.6 + TypeScript + Tailwind v4 (`@tailwindcss/turbopack`), 8 SQL migrations (`001`–`008`) with RLS + atomic inventory RPCs, `proxy.ts` session/auth guard, RBAC + TOTP MFA gate (`owner`, `admin`, `finance`), immutable audit logging, lazy Redis/BullMQ/Resend initialization, Vitest unit suite (`31/31` passing), and clean `next build`. Remaining Sprint 1 runtime E2E against live Supabase + Razorpay + Upstash awaits credentials from Section 0.

*This document is the living source of truth. It will be updated after each sprint with changed files, test results, known gaps and decisions.*
