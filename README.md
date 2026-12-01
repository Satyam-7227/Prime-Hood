# PRIME.HOOD

India-made premium streetwear e-commerce platform featuring **SCAN YOUR STORY** — built on Next.js App Router, Tailwind CSS v4, Supabase, Razorpay, and Shiprocket.

**Design Direction:** Hybrid Luxury Minimalism + Bold Urban Streetwear

---

## Technology Stack

- **Framework & Runtime:** Next.js 16.4.6 (App Router, Turbopack), React 19.3.0, TypeScript (strict)
- **Styling & UI:** Tailwind CSS v4.3.3 (`@tailwindcss/turbopack`, CSS-first `@theme inline`), `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `next-themes`
- **Typography (Self-Hosted):** `Manrope` (primary UI, navigation, body, headings) + `Newsreader` (selective italic editorial accents) via `next/font/google`
- **Database & Auth:** Supabase PostgreSQL (RLS enforced, atomic inventory RPCs), Supabase Auth (email auth, recovery, TOTP MFA AAL2 enforcement for privileged staff)
- **Cache, Rate Limiting & Queues:** Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`), BullMQ
- **Payments & Fulfilment:** Razorpay (India — UPI, cards, netbanking; server-side HMAC & verification), Shiprocket API
- **Email & Observability:** Resend, Sentry
- **Testing:** Vitest + React Testing Library (`unit`), Playwright (`e2e`), k6 (`load`)

---

## Project & Storefront Architecture

```text
Prime-Hood/
├── apps/web/
│   ├── app/
│   │   ├── globals.css                    # Tailwind v4 @theme tokens & .container-ph
│   │   ├── layout.tsx                     # Root layout, dark theme, self-hosted Manrope + Newsreader
│   │   ├── page.tsx                       # Storefront homepage (ISR 60s, live Supabase queries)
│   │   ├── (store)/
│   │   │   ├── layout.tsx                 # Shared StoreLayout wrapper
│   │   │   ├── collections/               # Collections listing & detail ([slug])
│   │   │   ├── products/[slug]/           # Product detail & AddToCartButton
│   │   │   ├── scan/                      # SCAN YOUR STORY preview (Coming Soon)
│   │   │   ├── cart/                      # Bag route (stub for Phase 4)
│   │   │   ├── search/                    # Search route (stub for Phase 2)
│   │   │   ├── contact/                   # Support contact page
│   │   │   └── policies/[slug]/           # Privacy, Terms, Shipping, Returns, Cancellation, Size Guide
│   │   ├── (auth)/                        # Login, Register, Reset Password (isolated from store nav)
│   │   ├── account/                       # Protected customer portal (orders, addresses, stories, MFA)
│   │   ├── admin/                         # Protected RBAC + AAL2 MFA admin panel
│   │   └── api/                           # Checkout, cart, webhooks, auth, inventory APIs
│   ├── components/
│   │   ├── ui/                            # Button, Badge, IconButton, BrandWordmark
│   │   ├── layout/                        # AnnouncementBar, SiteHeader, NavMenu, MobileNav, SiteFooter, StoreShell
│   │   ├── home/                          # HeroSection, CollectionsGrid, LatestProducts, BrandPhilosophy, ScanYourStoryFeature
│   │   └── product/                       # ProductCard (props-driven, Supabase image & stock status)
│   ├── lib/
│   │   └── config/site.ts                 # Centralized announcement, nav & footer config
│   ├── proxy.ts                           # Next.js 16 request proxy (session refresh, auth guards, rate limit)
│   └── tests/                             # Vitest unit tests & Playwright E2E tests
├── docs/
│   ├── screenshots/storefront/            # Verified Sprint 2 Phase 1 storefront screenshots
│   ├── PRIME_HOOD_MASTER_PLAN.md          # Master architecture & security blueprint
│   └── PRIME_HOOD_CURRENT_STATUS_AND_MASTER_ROADMAP.md
├── supabase/                              # SQL migrations (001..010) & seed
└── tests/                                 # Storage RLS integration & k6 load tests
```

---

## Design System & Approved Typography

### Color Palette (`apps/web/app/globals.css`)

| Token | Hex | Role |
|---|---|---|
| `--color-ph-black` | `#000000` | Primary site background |
| `--color-ph-graphite` | `#09090B` | Elevated sections, header drawer, footer |
| `--color-ph-surface` | `#121214` | Cards, panels, badges |
| `--color-ph-border` | `#27272A` | Hairline borders |
| `--color-ph-text` | `#FFFFFF` | Primary text |
| `--color-ph-muted` | `#A1A1AA` | Secondary & body text |
| `--color-ph-subtle` | `#71717A` | Eyebrow labels & muted metadata |
| `--color-ph-amber` | `#F59E0B` | Restrained accent (status tags & wordmark period) |
| `--color-ph-bone` | `#F4F4F5` | Editorial italic highlight |

### Official Typography: **Manrope + Newsreader**

- **Primary Font (`Manrope`, 400–700):** Navigation, buttons, body copy, product titles, pricing (`formatINR`), UI labels, and structural headings (`-0.025em` to `-0.03em` tracking).
- **Editorial Accent (`Newsreader`, 400–500 normal & italic):** Used selectively on editorial phrases (*"Bold Indian streetwear."*, *"Worn with intent."*, *"No QR codes."*, *"artwork."*).
- **Wordmark (`BrandWordmark`):** `PRIME` (Manrope Semibold, `#FFFFFF`) + `.` (Newsreader Italic, `#F59E0B`) + `HOOD` (Manrope Regular, `#A1A1AA`).
- **CSP Compliance:** Both fonts are downloaded and self-hosted at build time via `next/font/google`, keeping `font-src 'self'` strict in `next.config.ts`.

---

## Homepage & Responsive Storefront

### Homepage Sections (`apps/web/app/page.tsx`)

1. **HeroSection:** Eyebrow badge, Manrope + Newsreader editorial headline (*"Minimalist silhouettes. Bold Indian streetwear."*), Shop Now (`/collections`) and Scan Your Story (`/scan`) CTAs, plus an art-first campaign lookbook frame ready for official photography.
2. **CollectionsGrid:** Queries active Supabase `collections` (`limit(3)`, ordered by `sort_order`), rendering cards or an honest empty state (*"Collections dropping soon"*).
3. **LatestProducts:** Queries active Supabase `products` (`limit(4)`, ordered by `created_at DESC`) with variants, media, and available-to-sell (`on_hand - reserved - safety_stock`) inventory badges via `ProductCard`, or an honest empty state (*"New drops dropping soon"*).
4. **BrandPhilosophy:** Editorial overview (*"Built with restraint. Worn with intent."*) and three brand pillars (India-Made Craft, Restrained Form, Artwork Identity).
5. **ScanYourStoryFeature:** Explains the artwork-recognition concept and its current Coming Soon availability.

### Responsive Layout & Navigation

- **Shared Store Shell:** Wraps `/` and all `(store)` routes with `AnnouncementBar`, sticky glass `SiteHeader`, single `<main id="main-content">` landmark (with Skip-to-content link), and `SiteFooter`. Auth pages (`/login`, `/register`, `/reset-password`) remain isolated without storefront chrome.
- **Breakpoints Verified:**
  - **Desktop (`1280 × 800`):** Full horizontal nav (`Drops`, `Collections`, `Scan Your Story`), centered `PRIME.HOOD` wordmark, utility icons (`Search`, `Wishlist`, `Account`, `Shopping Bag`), 4-column footer.
  - **Tablet (`768 × 1024`):** Clean drawer trigger header (`lg:` desktop nav breakpoint avoids link/wordmark collision) and 2-column footer.
  - **Mobile (`375 × 812`):** Compact header (`Menu`, wordmark, `Search`, `Bag`), wrapped announcement bar, and accessible slide-in `MobileNav` drawer (`role="dialog"`, `aria-modal="true"`, `Tab`/`Shift+Tab` focus trap, `Escape` to close, focus restoration to trigger).

---

## SCAN YOUR STORY Status

**Concept:** Customers scan the **actual artwork printed on a PRIME.HOOD T-shirt or hoodie** — never a QR code — and successful artwork recognition routes directly to the matching product page.

**Current Status:** **Coming Soon (In Development).** Live browser camera artwork recognition is not active yet. Both the homepage feature block and `/scan` page communicate this status clearly without requesting camera permissions prematurely.

---

## Storefront Screenshots

| Homepage — Desktop (`1280 × 800`) | SCAN YOUR STORY Preview (`1280 × 800`) |
|---|---|
| ![PRIME.HOOD Homepage Desktop](docs/screenshots/storefront/homepage-desktop.png) | ![SCAN YOUR STORY Preview Page](docs/screenshots/storefront/scan-your-story-desktop.png) |

| Homepage — Tablet (`768 × 1024`) | Homepage — Mobile (`375 × 812`) |
|---|---|
| ![PRIME.HOOD Homepage Tablet](docs/screenshots/storefront/homepage-tablet.png) | ![PRIME.HOOD Homepage Mobile](docs/screenshots/storefront/homepage-mobile.png) |

---

## Development, Testing & Build Commands

> **Prerequisites:** Node.js >= 22.14, pnpm >= 9 (see root `apps/web/package.json` for script definitions)

```bash
# 1. Install dependencies
cd apps/web
pnpm install

# 2. Configure local environment variables (never commit real secrets)
cp .env.example .env.local

# 3. Start local development server
pnpm dev

# 4. Run TypeScript strict checks and ESLint
pnpm type-check
pnpm lint

# 5. Run unit tests (Vitest)
pnpm test:run

# 6. Run end-to-end tests (Playwright — Chromium & Mobile Chrome)
pnpm exec playwright test --project=chromium --project=mobile-chrome

# 7. Create production build
pnpm build
```

---

## Current Status & Known Limitations

| Area | Status | Notes |
|---|---|---|
| **Sprint 0 & 1 — Foundation, DB & Auth** | Complete | Supabase migrations `001`–`010` + RLS, `proxy.ts`, Auth + TOTP MFA, RBAC, backend adapters |
| **Sprint 2, Phase 1 — Storefront Design Foundation** | Complete | Design tokens, `Manrope + Newsreader`, `StoreShell`, `SiteHeader`, `MobileNav`, `SiteFooter`, Homepage, `ProductCard`, E2E suite |
| **Catalogue & Product Photography** | Pending Content | Active collections/products not published in DB yet; empty states and lookbook placeholders active |
| **Cart Drawer, Live Search & PLP Filters** | Pending Next Phases | `/cart` and `/search` routes render honest stubs |
| **Checkout UI, Shiprocket Dispatch & Workers** | Pending Next Phases | Backend checkout/webhook routes exist; customer checkout UI and workers pending |
| **SCAN YOUR STORY Recognition Engine** | Pending Dedicated Phase | `/scan` is an honest preview page |
| **Safari / WebKit Local E2E** | Pending Local Binary | `chromium` & `mobile-chrome` E2E passed (`32/32`); `safari` project requires `pnpm exec playwright install webkit` locally |

---

## Pre-Launch Checklist

- [ ] Verify return-policy periods (`7-day return window`) and refund timelines (`5–7 business days`).
- [ ] Verify published customer support hours (`contact` page).
- [ ] Complete Safari/WebKit testing across storefront flows.
- [ ] Test live `/collections/[slug]` and `/products/[slug]` pages once real catalogue data and imagery are published.
- [ ] Complete Razorpay payment and Shiprocket shipping integration verification.
- [ ] Implement and test the `SCAN YOUR STORY` artwork-recognition feature in its dedicated phase.

---

## Security Rules

- **Never** commit `.env*` files or real credentials (only `.env.example` templates belong in Git).
- **Never** trust browser-submitted prices, totals, or stock counts — server calculations are authoritative.
- **Never** store card numbers, CVV, or UPI PINs, or mark orders paid from a client-only callback.
- **Never** weaken `proxy.ts`, RBAC, RLS, TOTP MFA, or production CSP headers (`'unsafe-eval'` is strictly restricted to development mode).

See [docs/PRIME_HOOD_MASTER_PLAN.md](docs/PRIME_HOOD_MASTER_PLAN.md) for the full architecture and threat model.
