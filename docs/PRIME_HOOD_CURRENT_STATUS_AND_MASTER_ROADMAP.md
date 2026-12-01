# PRIME.HOOD — Complete Website Status, Functionality & Design Audit
## Production Platform Status, Current Inventory, Architectural Analysis & Master Roadmap

> **Document Type:** Production Status Audit, System Inventory & Master Implementation Roadmap  
> **Brand:** PRIME.HOOD (Premium Indian Streetwear)  
> **Repository:** `https://github.com/Satyam-7227/Prime-Hood.git` (`main`)  
> **Audit Date:** 30 November 2026  
> **Target Market:** India (`en_IN`, Currency: INR ₹ / Paise)  
> **Core Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Supabase (PostgreSQL 17+ / RLS / Auth / Storage), Razorpay (Payments), Shiprocket (Logistics), Upstash Redis / BullMQ (Queues & Rate Limiting), Resend (Transactional Email), Sentry (Observability).

---

## Executive Summary for the Business Owner

PRIME.HOOD is positioned as India's premier high-end streetwear brand with its signature **"SCAN YOUR STORY"** technology. The project recently completed **Sprint 1 (Foundation, Security Hardening & Remote Deployment)**.

### What is Real and Solid Today
1. **The Database & Security Architecture is Enterprise-Grade:** All 31 database tables, 44 Row-Level Security (RLS) policies, 10 security-hardened PostgreSQL stored procedures, and 7 Supabase Storage access rules are fully written, tested, and pushed to your live Supabase cloud project (`clirvhfrekiqanjhpkge` in Mumbai). Customer data, payment records, inventory balances, and private customer memory files are already protected by database-level security fences that cannot be bypassed from the browser.
2. **Payment & Stock Protection Backend is Implemented:** The backend checkout initiation (`/api/checkout/begin`), payment verification (`/api/checkout/verify`), Razorpay webhook handler (`/api/webhooks/razorpay`), and atomic database inventory reservation (`reserve_inventory`) are built with bank-grade precautions. They prevent double-spending, negative stock, and price tampering.
3. **Staff Access & Two-Factor Authentication is Operational:** The admin gate enforces server-side Role-Based Access Control (RBAC). High-privilege roles (`owner`, `admin`, `finance`) are strictly blocked until they complete Time-Based One-Time Password (TOTP) two-factor authentication (AAL2). An immutable, INSERT-only audit log records sensitive operations.

### What is Missing Before Customers Can Buy
1. **The Customer Storefront is Currently Minimal / Wireframe:** The homepage at `http://localhost:3000` is a minimal placeholder with two buttons and a status card. It lacks a persistent navigation header, sticky cart drawer, brand banner, lookbooks, drop announcements, reviews, and a high-conversion footer.
2. **Catalog Browsing & Search Need Interactivity:** While the database has tables for collections and products, the collection page has no filtering (size, color, fit, price), no sorting dropdown, and no pagination. The search page is a mock form that does not execute database queries.
3. **Cart & Checkout Frontend is Unfinished:** While the backend checkout and inventory reservation logic are complete, the customer-facing cart page is a placeholder ("Cart coming in Sprint 4-5"). There is no slide-over bag drawer, no guest-session cookie generator, and no multi-step checkout UI modal to enter delivery addresses and launch the Razorpay popup.
4. **Admin Panel UI Pages are Stubs:** 8 out of 11 admin sections (`products`, `inventory`, `orders`, `customers`, `promotions`, `stories`, `reports`, `settings`) currently display "Coming in Sprint X" placeholder badges. The database models exist, but the visual data tables, product creation forms, stock edit inputs, and shipping dispatch buttons are not yet built.
5. **Physical Garment Scanner (SCAN YOUR STORY) is Conceptual:** The database schema for artwork descriptors and digital stories is ready, but the browser camera scanner (OpenCV.js / WebAssembly) and story creation editor need to be developed.

Below is the complete, unfiltered inventory of every page, system, database table, and design requirement.

---

# PART 1 — CURRENT WEBSITE INVENTORY

An exhaustive route-by-route audit of every customer-facing page currently in the codebase (`apps/web/app/`).

```
+----------------------------------------------------------------------------------------------------+
|                                    CUSTOMER STOREFRONT INVENTORY                                   |
+--------------------------+------------------------------+--------------------+---------------------+
| Page / Route             | URL                          | Current Status     | DB Connected?       |
+--------------------------+------------------------------+--------------------+---------------------+
| Homepage                 | /                            | Minimal Prototype  | No (Static UI)      |
| All Collections          | /collections                 | Basic Listing      | Yes (Supabase ISR)  |
| Collection Detail        | /collections/[slug]          | Basic Product Grid | Yes (Supabase ISR)  |
| Product Detail Page      | /products/[slug]             | Working Skeleton   | Yes (Supabase ISR)  |
| Shopping Bag / Cart      | /cart                        | Placeholder Stub   | No (Static UI)      |
| Catalog Search           | /search                      | Mock Form Stub     | No (Static UI)      |
| Scan Your Story          | /scan                        | Prototype Stub     | No (Static UI)      |
| Customer Support         | /contact                     | Static Page        | No (Static UI)      |
| Legal & Policies         | /policies/[slug]             | Static Policies    | No (In-memory dict) |
| Customer Login           | /login                       | Functional Form    | Yes (Supabase Auth) |
| Customer Registration    | /register                    | Functional Form    | Yes (Supabase Auth) |
| Password Reset           | /reset-password              | Functional Form    | Yes (Supabase Auth) |
| Auth Callback Handler    | /auth/callback               | Functional Handler | Yes (Supabase Auth) |
| Account Dashboard        | /account                     | Partial Read       | Yes (Supabase DB)   |
| Saved Addresses          | /account/addresses           | Read-Only Stub     | Yes (Supabase DB)   |
| Customer Orders          | /account/orders              | Read-Only List     | Yes (Supabase DB)   |
| Order Details            | /account/orders/[number]     | Read-Only Detail   | Yes (Supabase DB)   |
| Edit Profile             | /account/profile/edit        | Read-Only Stub     | Yes (Supabase DB)   |
| Security & MFA           | /account/security            | Functional Form    | Yes (Supabase Auth) |
| My Stories               | /account/stories             | Read-Only List     | Yes (Supabase DB)   |
| Saved Wishlist           | /account/wishlist            | Read-Only List     | Yes (Supabase DB)   |
+--------------------------+------------------------------+--------------------+---------------------+
```

---

### 1.1 Homepage
- **Route:** `apps/web/app/page.tsx`
- **URL:** `/` (e.g., `http://localhost:3000/`)
- **Purpose:** Brand landing page, hero campaign showcase, conversion entry point for drops, and entry into "SCAN YOUR STORY".
- **What currently appears:**
  - Black background with centered text: *"India-Made Premium Streetwear"*.
  - Headline: `PRIME.HOOD`.
  - Subtitle: *"Every piece tells a story. Scan yours."*
  - Two buttons: `Shop Now` and `Scan Your Story`.
  - Fixed technical status widget in bottom-right corner: *"Sprint 1 — Foundation: Next.js scaffold, Database migrations, Auth proxy..."*
- **Buttons and interactions:**
  - `Shop Now` button: Navigates to `/collections`.
  - `Scan Your Story` button: Navigates to `/scan`.
- **What actually works:** The Next.js page renders cleanly with strict security headers (CSP, HSTS, X-Frame-Options: DENY).
- **What is incomplete:**
  - No global site navigation header or logo.
  - No shopping cart icon / indicator.
  - No announcement bar (e.g., "Free shipping across India on orders over ₹499").
  - No hero video or editorial streetwear imagery.
  - No featured collection grid or "Latest Drops" product carousel.
  - No visual explanation or interactive demonstration of "SCAN YOUR STORY".
  - No customer reviews, press mentions, or social proof.
  - No brand footer with customer care links, size guide, or newsletter sign-up.
- **What is missing for a professional e-commerce experience:** Complete luxury streetwear UI overhaul. Needs high-impact visual lookbook sections, dynamic drop countdown timer, oversized product imagery, customer review marquee, sticky header with quick search and slide-over bag drawer.

---

### 1.2 All Collections
- **Route:** `apps/web/app/(store)/collections/page.tsx`
- **URL:** `/collections`
- **Purpose:** Display all active drops and apparel collections (e.g., "Season 01: Origins", "Heavyweight Hoodies", "Oversized Tees").
- **What currently appears:**
  - Title: `Collections` with subtitle *"Every drop tells a story."*
  - Responsive 3-column card grid rendering active collections queried directly from Supabase (`status = 'active'`).
  - Empty state message when no collections exist: *"New drops coming soon."*
- **Buttons and interactions:**
  - Clicking any collection card navigates to `/collections/[slug]`.
- **What actually works:** Live database query to the `collections` table with Next.js ISR (Incremental Static Regeneration, revalidating every 60 seconds). Images are mapped to the public `product-assets` Supabase Storage bucket.
- **What is incomplete:**
  - No hero banner for the current flagship collection.
  - No drop release dates or "Sold Out / Coming Soon" indicators.
  - No collection sorting or filtering.
- **What is missing for a professional e-commerce experience:** Editorial drop presentation with high-resolution campaign photography, release status tags ("Limited to 200 Pieces"), and direct "Quick Shop" triggers.

---

### 1.3 Collection Detail / Product Listing Page (PLP)
- **Route:** `apps/web/app/(store)/collections/[slug]/page.tsx`
- **URL:** `/collections/[slug]` (e.g., `/collections/season-01`)
- **Purpose:** Show all garments within a specific collection, with pricing, stock indicators, and variant options.
- **What currently appears:**
  - Breadcrumb navigation (`Collections / [Collection Name]`).
  - Collection title and description.
  - Responsive grid (1 to 4 columns) displaying products linked to the collection via `product_collections`.
  - Product card includes cover image, product name, starting price in Indian Rupees (`formatINR`), and an "Out of Stock" overlay if Available-to-Sell (ATS) is zero.
- **Buttons and interactions:**
  - Breadcrumb links back to `/collections`.
  - Clicking any product card navigates to `/products/[slug]`.
- **What actually works:** Fetches real products, variants, media, and inventory balances from Supabase. Calculates the lowest variant price dynamically and displays "Out of Stock" badge when `(on_hand - reserved - safety_stock) <= 0`.
- **What is incomplete:**
  - The page code declares URL search parameters (`size`, `colour`, `sort`, `page`), but **no filter or sort UI exists**, and the parameters are not passed to the database query.
  - No pagination or infinite scroll (if a collection has 50 items, all load at once).
  - No color swatches on the product cards.
  - No "Quick Add to Bag" or "Add to Wishlist" button on product cards.
- **What is missing for a professional e-commerce experience:** Left-sidebar or mobile drawer filters for Size (S, M, L, XL, XXL), Color, Fit (Oversized, Boxy, Relaxed), and Price Range. Sticky sorting dropdown ("Price: Low to High", "Newest", "Best Selling").

---

### 1.4 Product Detail Page (PDP)
- **Route:** `apps/web/app/(store)/products/[slug]/page.tsx` & `add-to-cart-button.tsx`
- **URL:** `/products/[slug]` (e.g., `/products/prime-heavyweight-hoodie-black`)
- **Purpose:** Individual garment showcase, sizing selector, color selector, pricing, garment specifications, DTF print details, and "Add to Bag" interaction.
- **What currently appears:**
  - Two-column desktop layout (Left: Product Media Gallery; Right: Product Information & Purchase Controls).
  - Media: Displays primary image and up to 4 thumbnail images from `product_media`.
  - Brand tag, Product Title, dynamic INR price (`₹X,XXX incl. GST`), and original price strike-through (`compare_at_paise`).
  - Color selector buttons.
  - Size selector buttons (`S`, `M`, `L`, `XL`, `XXL`) with out-of-stock strikethrough and disabled states.
  - Dynamic stock indicator: *"In stock"*, *"Only X left!"* (yellow warning when $\le 3$), or *"Out of stock"*.
  - Quantity selector (1 to 10).
  - `Add to Bag` button.
  - Garment description section: *"About this piece"*.
  - Basic shipping notes: *"Free shipping on orders above ₹499"*, *"7-day return policy"*.
- **Buttons and interactions:**
  - Color buttons: Switch active color and reset selected size.
  - Size buttons: Select variant SKU and recompute Available-to-Sell stock.
  - Quantity counter (`-` / `+`): Increments quantity between 1 and 10.
  - `Add to Bag`: Calls API endpoint `POST /api/cart/add`. Shows green success badge or red error toast.
  - `Size guide` link: Navigates to `/policies/size-guide`.
- **What actually works:** Real-time client-side variant matching. Accurately pulls active variants and stock balances from Supabase. Submits cart items to the server.
- **What is incomplete:**
  - **The Guest Cart Bug:** If a guest user clicks `Add to Bag`, the backend fails with HTTP 401 because the guest session cookie (`ph_session`) is not yet initialized anywhere on the site.
  - No image zoom / lightbox modal for high-detail streetwear print inspection.
  - No interactive visual size recommendation modal (measurements in inches/cm for chest, length, shoulder).
  - No fabric composition & GSM specifications (e.g., "400 GSM 100% French Terry Cotton").
  - No "SCAN YOUR STORY" artwork preview (showing what digital unlock comes with this specific shirt).
  - No verified customer reviews or star ratings widget.
  - No "Complete the Look" / recommended pairing carousel.
- **What is missing for a professional e-commerce experience:** High-end streetwear PDP aesthetics: full-height editorial photography slider, size guide modal with model height/fit details, delivery pincode checker ("Check delivery time to your pincode"), and animated slide-out cart drawer on add-to-cart.

---

### 1.5 Shopping Cart / Bag
- **Route:** `apps/web/app/(store)/cart/page.tsx`
- **URL:** `/cart`
- **Purpose:** View items added to bag, adjust quantities, apply discount coupons, review GST and shipping fees, and initiate checkout.
- **What currently appears:**
  - Header: `Your Bag` with link `Continue shopping →`.
  - Placeholder box with text: *"Interactive cart management, coupon verification, and Razorpay checkout complete in Sprints 4–5."*
  - Button: `Browse Collections` linking to `/collections`.
- **Buttons and interactions:** Navigation links only.
- **What actually works:** Renders a clean static layout with robots `noindex`.
- **What is incomplete:** **The customer cart UI is completely unbuilt.** There is no list of items, no price calculation, no quantity editor, no item removal button, and no checkout button.
- **What is missing for a professional e-commerce experience:**
  - Slide-over mini-cart drawer (accessible from anywhere on the website).
  - Dedicated cart page displaying line items, variant thumbnails, selected size/color, unit price, quantity stepper, and remove icon.
  - Coupon code input box with live validation against the `coupons` database table.
  - Free shipping progress bar (e.g., "Add ₹150 more to unlock Free Express Shipping across India").
  - Clear order summary breakdown (Subtotal, Coupon Discount, Estimated GST, Shipping, Total in ₹).
  - Prominent "Proceed to Checkout" primary CTA button.

---

### 1.6 Catalog Search
- **Route:** `apps/web/app/(store)/search/page.tsx`
- **URL:** `/search?q=...`
- **Purpose:** Fast keyword search across product titles, descriptions, categories, and collections.
- **What currently appears:**
  - Back link: `← Browse Collections`.
  - Headline: `Search`.
  - Search input bar with placeholder: *"Search oversized tees, hoodies, drops…"*.
  - `Search` button.
  - Results card displaying: *"Full-text trigram catalogue search for '[keyword]' activates in Sprint 2."*
- **Buttons and interactions:** Form sends a standard `GET /search?q=...`.
- **What actually works:** The form captures the query string from the URL.
- **What is incomplete:** **No database search query is performed.** The page only prints the searched word back to the user.
- **What is missing for a professional e-commerce experience:**
  - Instant live search modal (drop-down search suggestions as the user types).
  - Database PostgreSQL trigram (`pg_trgm`) fuzzy matching to handle typos (e.g., "hoody" $\rightarrow$ "hoodie").
  - Search result cards showing product images, prices, and stock status.
  - Filter chips on search results ("In Stock Only", "Hoodies", "Tees").

---

### 1.7 Scan Your Story (Brand Feature Page)
- **Route:** `apps/web/app/(store)/scan/page.tsx`
- **URL:** `/scan`
- **Purpose:** The signature brand experience — customers scan the DTF artwork print or NFC/QR tag on their physical PRIME.HOOD garment to unlock its digital story, ownership certificate, and multimedia memories.
- **What currently appears:**
  - Brand header: `PRIME.HOOD`.
  - Headline: `Scan Your Story`.
  - Subtitle: *"Point your camera at the artwork on your PRIME.HOOD piece to unlock the story behind it."*
  - Camera access and privacy explanation box.
  - Center placeholder graphic with camera icon and text: *"Scanner coming in Sprint 7. OpenCV.js browser-side matching + server-side verification..."*
  - Links: `Claim your story manually` (`/account/stories`) and `Contact support` (`/contact`).
- **Buttons and interactions:** Static navigation links only.
- **What actually works:** Privacy disclosure layout is present.
- **What is incomplete:** **The camera scanner does not exist yet.** No WebRTC camera feed, no QR/barcode decoder, and no computer vision artwork matcher are active.
- **What is missing for a professional e-commerce experience:**
  - WebRTC live camera viewfinder with a luxury targeting reticle.
  - High-speed QR / code scanner fallback for instant scanning in low-light environments.
  - Interactive onboarding animation explaining how scanning works.
  - Direct gateway into the claimed piece's digital storyline and ownership certificate.

---

### 1.8 Customer Support & Contact
- **Route:** `apps/web/app/(store)/contact/page.tsx`
- **URL:** `/contact`
- **Purpose:** Customer service, order queries, sizing assistance, and Indian statutory grievance redressal.
- **What currently appears:**
  - Heading: `Contact Us`.
  - Official support email: `support@primhood.in`.
  - Operating hours: *"Monday – Saturday, 10:00 AM – 7:00 PM IST"*.
  - Direct links to Shipping, Returns, Privacy, and Terms policies.
- **Buttons and interactions:** Mailto link and policy links.
- **What actually works:** Static content renders correctly.
- **What is incomplete:** No interactive contact inquiry form (name, email, order number dropdown, message), and no WhatsApp chat widget (crucial for Indian streetwear shoppers).
- **What is missing for a professional e-commerce experience:** Interactive contact form writing to a support inbox or ticketing system, WhatsApp live chat floating button, and an expandable FAQ accordion.

---

### 1.9 Legal, Shipping & Returns Policies
- **Route:** `apps/web/app/(store)/policies/[slug]/page.tsx`
- **URL:** `/policies/[slug]` (supports: `/privacy`, `/terms`, `/shipping`, `/returns`, `/cancellation`, `/size-guide`)
- **Purpose:** Mandatory Indian e-commerce consumer compliance, payment gateway requirements (Razorpay KYC requires clear policy pages), and customer guidance.
- **What currently appears:**
  - Dynamic page rendering structured sections based on the slug.
  - Complete, professional policy copy tailored to PRIME.HOOD:
    - `privacy`: Explains data collection, Razorpay payment security, and private-by-default SCAN YOUR STORY data.
    - `terms`: Outlines INR pricing, GST inclusion, server-authoritative checkout, and ownership rules.
    - `shipping`: Outlines 1-2 day dispatch via Shiprocket, free delivery above ₹499, and live AWB tracking.
    - `returns`: Specifies 7-day return/exchange window for unworn items with original tags.
    - `cancellation`: Rules for cancelling before dispatch.
    - `size-guide`: Explains relaxed boxy streetwear fit and washing care.
- **Buttons and interactions:** Back to home link.
- **What actually works:** Full static rendering with dynamic page titles and metadata.
- **What is incomplete:** The size guide is currently plain text; it lacks visual dimension diagrams and measurement tables (chest, length, sleeve).
- **What is missing for a professional e-commerce experience:** Visual measurement tables with cm/inch toggle, garment care icons, and interactive return request button linking directly to customer orders.

---

### 1.10 Customer Authentication (Login, Register, Password Recovery)
- **Routes:**
  - `apps/web/app/(auth)/login/page.tsx` & `login-form.tsx`
  - `apps/web/app/(auth)/register/page.tsx` & `register-form.tsx`
  - `apps/web/app/(auth)/reset-password/page.tsx` & `reset-password-form.tsx`
  - `apps/web/app/auth/callback/route.ts`
- **URLs:** `/login`, `/register`, `/reset-password`, `/auth/callback`
- **Purpose:** Customer identity management, password recovery, session establishment, and staff login routing.
- **What currently appears:**
  - Clean, minimal dark-mode cards with PRIME.HOOD branding.
  - Login: Email and password fields, submit button, "Forgot password?" link, and link to registration. If `?admin=1` is present in the URL, the title changes to "Staff Login".
  - Register: Full Name, Email, Password, Confirm Password, and submit button.
  - Reset Password: Email input to trigger password reset link.
- **Buttons and interactions:**
  - Login: Submits credentials to `supabase.auth.signInWithPassword`. On success, redirects to `/account` or the requested destination (`redirectTo`). On error, displays user-friendly error message.
  - Register: Validates input with Zod (min 8 chars, 1 uppercase, 1 number, matching confirmation). Submits to `supabase.auth.signUp`. Automatically links name into user metadata and displays confirmation notification: *"Check your email! We've sent a verification link."*
  - Password Reset: Submits to `supabase.auth.resetPasswordForEmail`.
- **What actually works:** **Fully functional.** Connected to live Supabase Auth. Form validation, error handling, password complexity enforcement, and auth callback token exchange are completely implemented.
- **What is incomplete:** No Google 1-Tap / OAuth sign-in option, and no mobile OTP login (phone-based login via SMS/WhatsApp), which provides significantly higher conversion in India.
- **What is missing for a professional e-commerce experience:** "Sign in with Google" button, phone OTP sign-in, and guest-to-customer account creation during checkout.

---

### 1.11 Customer Account Portal
- **Routes:**
  - Dashboard: `apps/web/app/account/page.tsx`
  - Addresses: `apps/web/app/account/addresses/page.tsx`
  - Order History: `apps/web/app/account/orders/page.tsx`
  - Order Details: `apps/web/app/account/orders/[number]/page.tsx`
  - Profile Edit: `apps/web/app/account/profile/edit/page.tsx`
  - Security & MFA: `apps/web/app/account/security/page.tsx` & `security-settings.tsx`
  - Stories: `apps/web/app/account/stories/page.tsx`
  - Wishlist: `apps/web/app/account/wishlist/page.tsx`
  - Auth Guard: `apps/web/app/account/_lib/get-customer.ts`
- **URLs:** `/account`, `/account/addresses`, `/account/orders`, `/account/orders/[number]`, `/account/profile/edit`, `/account/security`, `/account/stories`, `/account/wishlist`
- **Purpose:** Central customer portal for tracking orders, managing Indian shipping addresses, viewing digital story unlocks, saving wishlist items, and managing security.
- **What currently appears across the sections:**
  - **Account Guard:** If not logged in, automatically redirects to `/login?redirectTo=...`. Validates that the customer row exists in `users`.
  - **Dashboard (`/account`):** Displays customer name, email, phone, membership date, quick navigation cards (Orders, Addresses, Wishlist, Stories), and a summary list of the 5 most recent orders with status badges (`paid`, `fulfilled`, `pending_payment`, `cancelled`, `refunded`) and INR amounts.
  - **Addresses (`/account/addresses`):** Fetches rows from the `addresses` table. If none exist, shows text: *"No saved addresses yet. Address creation & editing activates in Sprint 3."*
  - **Orders (`/account/orders`):** Lists all past customer orders with order numbers (`PH-YYYYMMDD-XXXX`), order date, status badge, and total price.
  - **Order Detail (`/account/orders/[number]`):** Dedicated order breakdown. Shows line items, item snapshot name, SKU snapshot, quantity, unit price, subtotal, shipping fee, GST breakdown, and total. Protected by strict user ownership check (IDOR guard).
  - **Profile Edit (`/account/profile/edit`):** Read-only display of Name, Email, and Phone, with message: *"Self-service profile editing activates in Sprint 3."*
  - **Security & MFA (`/account/security`):** **Fully working.** Shows active TOTP factors, allows setting up Google Authenticator / 1Password via QR code and secret key, verifies TOTP codes, and allows password changes with length and confirmation validation.
  - **Stories (`/account/stories`):** Queries `stories` table where `owner_id = user.id`. Shows empty state or card list of unlocked garments.
  - **Wishlist (`/account/wishlist`):** Queries `wishlists` table. Displays count or empty state.
- **What actually works:** Authentication guard, database reading of profile, order history, order items, and two-factor TOTP authentication management are completely functional.
- **What is incomplete:**
  - Address book: Cannot create, edit, or delete addresses.
  - Profile edit: Cannot change name or phone number.
  - Order details: Lacks live Shiprocket tracking timeline (e.g., "Picked up", "In Transit", "Out for Delivery") and invoice PDF download.
  - Wishlist: Cannot add or remove products from wishlist.
  - Stories: Cannot edit story text or upload photo memories.
- **What is missing for a professional e-commerce experience:** Complete interactive address management modal with Indian pincode auto-fill (city/state), live AWB tracking progress bar, one-click tax invoice download, and story multimedia uploader.

---

# PART 2 — ADMIN PANEL AUDIT

An exhaustive inspection of every administrative route, component, and access barrier in `apps/web/app/admin/`.

```
+----------------------------------------------------------------------------------------------------------+
|                                           ADMIN PANEL INVENTORY                                          |
+--------------------------+-----------------------+------------------------+-------------------+----------+
| Section                  | URL                   | Implementation Status  | DB Connected?     | Min Role |
+--------------------------+-----------------------+------------------------+-------------------+----------+
| Admin Layout & Nav       | /admin/*              | Fully Implemented      | Yes (RBAC + MFA)  | Staff    |
| Admin Dashboard          | /admin/dashboard      | Partially Implemented  | Yes (Live metrics)| Staff    |
| Products & Catalogue     | /admin/products       | UI Stub (Coming S2)    | Backend Ready     | Content  |
| Inventory Control        | /admin/inventory      | UI Stub (Coming S4)    | Backend Ready     | Inventory|
| Orders & Fulfilment      | /admin/orders         | UI Stub (Coming S6)    | Backend Ready     | Fulfilment|
| Customers Management     | /admin/customers      | UI Stub (Coming S3)    | Backend Ready     | Support  |
| Promotions & Coupons     | /admin/promotions     | UI Stub (Coming S4)    | Backend Ready     | Admin    |
| Stories & Scanner        | /admin/stories        | UI Stub (Coming S7)    | Backend Ready     | Content  |
| Staff & Roles            | /admin/staff          | Partially Implemented  | Yes (Read-only)   | Admin    |
| Reports & Analytics      | /admin/reports        | UI Stub (Coming S8)    | Backend Ready     | Finance  |
| Audit Log                | /admin/audit          | Partially Implemented  | Yes (Live 50 logs)| Owner    |
| Platform Settings        | /admin/settings       | UI Stub (Coming S8)    | Backend Ready     | Owner    |
+--------------------------+-----------------------+------------------------+-------------------+----------+
```

---

### 2.1 Admin Layout, Security Enforcer & Sidebar
- **Files:** `apps/web/app/admin/layout.tsx`, `admin-sidebar.tsx`, `_lib/require-admin.ts`
- **Implementation Status:** **Fully Implemented.**
- **How it works:**
  1. `requireAdmin()` executes on the server before rendering any admin screen.
  2. Verifies that the user is logged in; otherwise redirects to `/login?admin=1`.
  3. Verifies that the user's account status is `active` in the `users` table.
  4. Verifies that the user has an assigned staff role in `user_roles` (`owner`, `admin`, `inventory`, `fulfilment`, `support`, `content`, `finance`, `analyst`).
  5. **MFA Enforcer:** If the user has a privileged role (`owner`, `admin`, `finance`), it inspects the session's Authenticator Assurance Level (AAL). If the session is not `aal2` (meaning they have not verified their 6-digit TOTP code), it redirects them immediately to `/account/security` with `mfa_challenge=1` or `mfa_enroll=1`.
  6. The `AdminSidebar` dynamically hides and shows menu items based on the user's granular role. Includes a secure `Sign out` action.
- **Missing Elements:** Mobile hamburger navigation for tablet/phone admin access.

---

### 2.2 Admin Dashboard
- **Route:** `apps/web/app/admin/dashboard/page.tsx`
- **URL:** `/admin/dashboard`
- **Implementation Status:** **Partially Implemented (Live Data Read).**
- **Connected Operations:**
  - Queries `orders` table for the last 30 days. Calculates gross revenue in INR from paid and fulfilled orders.
  - Queries count of orders stuck in `pending_payment`.
  - Queries `inventory_balances` table to calculate how many SKUs are currently at or below their `safety_stock` threshold.
  - Displays KPI summary cards: `Revenue (30d)`, `Orders (30d)`, `Pending Payment`, `Low Stock SKUs`.
  - Displays automated alert banners: yellow warning for pending payments; red warning for critical stock levels.
  - Lists the 10 most recent orders with status badges and INR totals.
- **Missing Elements:** Interactive date range filter (7d, 30d, 90d, custom), sales trend chart, return rate metrics, and quick action buttons.

---

### 2.3 Products & Catalogue Management
- **Route:** `apps/web/app/admin/products/page.tsx`
- **URL:** `/admin/products`
- **Implementation Status:** **UI Stub (Backend DB Ready).**
- **Current Behavior:** Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 2"*. Requires `products:read` permission.
- **Database Status:** The backend tables (`products`, `product_variants`, `product_media`, `collections`, `product_collections`) are fully created in Supabase with RLS policies and tax category rules.
- **Missing Elements:**
  - Product listing table with search, category filter, and status toggles (`draft`, `active`, `archived`).
  - Product creation / edit form: Title, slug generator, brand, rich-text description, HSN code, GST rate dropdown (0%, 5%, 12%, 18%).
  - Variant matrix manager: Generate SKU combinations by Size and Color with individual pricing (`price_paise`, `compare_at_paise`) and garment weight.
  - Media uploader: Drag-and-drop image upload directly into the `product-assets` Supabase Storage bucket with reordering and alt-text tags.

---

### 2.4 Inventory Management Hub
- **Route:** `apps/web/app/admin/inventory/page.tsx`
- **URL:** `/admin/inventory`
- **Implementation Status:** **UI Stub (Backend Functions Ready).**
- **Current Behavior:** Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 4"*. Requires `inventory:*` permission.
- **Database Status:** The backend tables (`inventory_balances`, `inventory_movements`, `inventory_reservations`, `inventory_locations`) and atomic PostgreSQL stored procedures (`reserve_inventory`, `consume_reservation`, `release_reservation`) are active in the database.
- **Missing Elements:**
  - Real-time stock balance data table: SKU, Garment Name, Size, Color, On Hand, Reserved, Safety Stock, Available-to-Sell (ATS).
  - Stock adjustment modal: Add or remove inventory with mandatory audit reason logging (`purchase_order`, `damaged`, `cycle_count`, `theft`).
  - Active reservation inspector: View pending checkout locks and expire/release them manually if needed.
  - Bulk CSV inventory import/export for warehouse stock takes.

---

### 2.5 Order & Fulfilment Management
- **Route:** `apps/web/app/admin/orders/page.tsx`
- **URL:** `/admin/orders`
- **Implementation Status:** **UI Stub (Backend DB Ready).**
- **Current Behavior:** Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 6"*. Requires `orders:read` permission.
- **Database Status:** The `orders`, `order_items`, `payments`, `shipments`, and `returns` tables exist.
- **Missing Elements:**
  - Order search and filtering by status (`pending_payment`, `paid`, `processing`, `fulfilled`, `cancelled`, `refunded`), date, customer, and payment ID.
  - Order packing and fulfillment workflow: One-click "Dispatch via Shiprocket" button that calls the Shiprocket API, generates the AWB, assigns the courier, and downloads the shipping label PDF.
  - Manual order cancellation and partial/full refund triggers.

---

### 2.6 Customer Management (CRM)
- **Route:** `apps/web/app/admin/customers/page.tsx`
- **URL:** `/admin/customers`
- **Implementation Status:** **UI Stub (Backend DB Ready).**
- **Current Behavior:** Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 3"*. Requires `customers:read` permission.
- **Database Status:** The `users` and `addresses` tables exist.
- **Missing Elements:**
  - Customer directory table with search by name, email, or phone.
  - 360-degree customer view: Lifetime spend, total orders, average order value, claimed digital stories, and saved addresses.
  - Staff customer actions: Disable account, trigger password reset email, add internal staff support notes.

---

### 2.7 Promotions & Coupons Management
- **Route:** `apps/web/app/admin/promotions/page.tsx`
- **URL:** `/admin/promotions`
- **Implementation Status:** **UI Stub (Backend DB Ready).**
- **Current Behavior:** Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 4"*. Requires `promotions:*` permission.
- **Database Status:** The `coupons` and `coupon_usages` tables exist with usage limits, expiry timestamps, minimum order amounts, and discount type enums (`percentage`, `fixed_amount`).
- **Missing Elements:**
  - Promotion list showing active codes, redemption counts, and discount totals.
  - Coupon creator: Set code (e.g., `PRIME10`), discount percentage or fixed INR amount, minimum cart value, start/end dates, total usage cap, and per-customer limit.

---

### 2.8 Stories & Scanner Registry
- **Route:** `apps/web/app/admin/stories/page.tsx`
- **URL:** `/admin/stories`
- **Implementation Status:** **UI Stub (Backend DB Ready).**
- **Current Behavior:** Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 7"*. Requires `stories:moderate` permission.
- **Database Status:** The `designs`, `design_descriptors`, `physical_items`, `stories`, and `story_reports` tables exist.
- **Missing Elements:**
  - Physical garment registry: Link serial numbers / QR codes to artwork designs and physical shirts.
  - Moderation queue: Review customer-uploaded story text and photos flagged for inappropriate content.
  - Abuse reports dashboard: Resolve reports from `story_reports`.

---

### 2.9 Staff & Role Management
- **Route:** `apps/web/app/admin/staff/page.tsx`
- **URL:** `/admin/staff`
- **Implementation Status:** **Partially Implemented (Live Data Read).**
- **Connected Operations:** Queries `user_roles` joined with `users`. Displays staff member name, email, assigned role, and assignment timestamp. Requires `staff:assign` permission.
- **Missing Elements:**
  - Staff invitation form (invite team member by email with specific role).
  - Role editor (change staff role from `support` to `fulfilment`).
  - Revoke staff access button.

---

### 2.10 Reports & Analytics
- **Route:** `apps/web/app/admin/reports/page.tsx`
- **URL:** `/admin/reports`
- **Implementation Status:** **UI Stub (Backend DB Ready).**
- **Current Behavior:** Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 8"*. Requires `reports:read` permission.
- **Database Status:** Tables `orders`, `order_items`, `payments`, `inventory_movements` provide complete raw financial and stock data.
- **Missing Elements:**
  - GST Sales Report: Indian GSTR-1 compatible CSV export summarizing B2C sales by state, HSN code, taxable value, CGST, SGST, and IGST.
  - Razorpay Settlement Reconciliation report.
  - Dead stock and best-seller performance report.

---

### 2.11 Audit Log Viewer
- **Route:** `apps/web/app/admin/audit/page.tsx`
- **URL:** `/admin/audit`
- **Implementation Status:** **Partially Implemented (Live Data Read).**
- **Connected Operations:** Restricted exclusively to the `owner` role. Queries the immutable `audit_logs` table. Displays the last 50 privileged actions with action name, entity, entity ID, actor role, and Indian timestamp.
- **Missing Elements:** JSON before/after state diff modal, filter by action or actor, and date range selector.

---

### 2.12 Platform Settings
- **Route:** `apps/web/app/admin/settings/page.tsx`
- **URL:** `/admin/settings`
- **Implementation Status:** **UI Stub.**
- **Current Behavior:** Restricted exclusively to the `owner` role. Displays `AdminSectionStub` with badge *"Full operational UI is scheduled for Sprint 8"*.
- **Missing Elements:** Configuration UI for free shipping threshold (currently hardcoded at ₹499 in code), return window days, tax configurations, and operational toggle (e.g., "Maintenance Mode").

---

# PART 3 — FUNCTIONALITY AUDIT (20 CORE SYSTEMS)

A rigorous audit of the 20 primary functional systems required for a production online clothing brand.

```
+-----------------------------------------------------------------------------------------------------------------+
|                                            20-SYSTEM FUNCTIONALITY MATRIX                                       |
+-----+---------------------------------------+------------------------+-------------------+----------------------+
| #   | System                                | Status                 | Backend Quality   | UI / Customer State  |
+-----+---------------------------------------+------------------------+-------------------+----------------------+
| 1   | Customer Auth & Registration          | Fully Implemented      | Enterprise        | Complete (Needs OTP) |
| 2   | Customer Profile & Addresses          | Foundation Ready       | Enterprise        | Read-only (Needs CRUD)|
| 3   | Product Catalogue                     | Foundation Ready       | Enterprise        | Basic (Needs Filters)|
| 4   | Product Media & Storage               | Foundation Ready       | Enterprise        | Needs Admin Uploader |
| 5   | Sizes, Colors & Variant Matrix        | Foundation Ready       | Enterprise        | Working on PDP       |
| 6   | Product Search & Discovery            | Mock Form Only         | Schema Ready      | Needs pg_trgm wiring |
| 7   | Shopping Cart Engine                  | Backend Ready          | Enterprise        | Needs UI & Guest Fix |
| 8   | Inventory & Stock Reservation         | Fully Implemented      | Bank-Grade RPC    | Needs Admin Controls |
| 9   | Checkout Flow                         | Backend Ready          | Enterprise        | Needs Frontend Modal |
| 10  | Razorpay Payment Integration          | Backend Ready          | Bank-Grade        | Needs SDK Client     |
| 11  | Payment Webhook Processing            | Fully Implemented      | Enterprise        | Async Handler Ready  |
| 12  | Order Creation & Status Lifecycle     | Fully Implemented      | Enterprise        | State Machine Active |
| 13  | Shiprocket Logistics Integration      | Adapter Built          | High Quality      | Needs Queue Wiring   |
| 14  | Tracking & Delivery Updates           | Webhook Built          | High Quality      | Needs Customer View  |
| 15  | Returns, Exchanges & Refunds          | Schema & Webhook Ready | High Quality      | Needs Customer Portal|
| 16  | Reviews & Ratings                     | Schema & RPC Guarded   | High Quality      | Needs Storefront UI  |
| 17  | Customer Wishlist                     | Schema & Read Built    | High Quality      | Needs Button & Toggle|
| 18  | SCAN YOUR STORY                       | Schema & Security Ready| High Quality      | Needs Camera Scanner |
| 19  | Email Notifications (Resend)          | Templates Built        | High Quality      | Needs Worker Trigger |
| 20  | Admin Security, RBAC & MFA            | Fully Implemented      | Enterprise        | Active & Enforced    |
+-----+---------------------------------------+------------------------+-------------------+----------------------+
```

---

### 3.1 Customer Authentication & Registration
- **Already Implemented:** Secure email/password login, registration with password complexity enforcement, password recovery request, auth callback exchange, and customer profile synchronization trigger (`handle_new_auth_user`).
- **Foundation / Placeholder:** Social login (Google) and Phone OTP login.
- **Still Needs Development:** Integration of Supabase Google OAuth provider and Indian SMS/WhatsApp OTP provider (MSG91 or Twilio) for frictionless mobile customer onboarding.
- **Credentials Needed:** Supabase Auth URL and Anon Key (active); Google Client ID/Secret (for Google login); SMS provider API keys (optional).
- **How to Test:** Run Playwright test `apps/web/tests/e2e/smoke.spec.ts`. Manually register a test user at `http://localhost:3000/register`.

---

### 3.2 Customer Profile & Addresses
- **Already Implemented:** Database table `addresses` with Indian address fields (recipient, line1, line2, city, state, postal_code, phone, is_default), customer ownership RLS policies, and read-only display on `/account/addresses`.
- **Foundation / Placeholder:** The account page has no form to add, edit, or delete delivery addresses.
- **Still Needs Development:** Address CRUD modal on `/account/addresses` and inside the checkout flow, with 6-digit Indian PIN code auto-fill (fetching city and state via India Post API or Shiprocket).
- **Credentials Needed:** None for basic CRUD; Shiprocket or postal API for PIN validation.
- **How to Test:** Run Supabase SQL insert test for `addresses`; verify RLS prevents reading another customer's address.

---

### 3.3 Product Catalogue
- **Already Implemented:** Database tables `products`, `collections`, `product_collections` with status controls (`draft`, `active`, `archived`), tax categories (`clothing_standard`), and HSN codes. Server-side ISR page fetching on `/collections` and `/collections/[slug]`.
- **Foundation / Placeholder:** The storefront only renders simple grids. No collection-level banners, stories, or drop countdowns.
- **Still Needs Development:** Rich catalogue browsing features, category taxonomies (Hoodies, Oversized T-Shirts, Bottoms, Accessories), and Admin catalogue editor.
- **Credentials Needed:** None.
- **How to Test:** Query Supabase `products` table directly or browse `/collections`.

---

### 3.4 Product Images & Media Storage
- **Already Implemented:** Dedicated public Supabase Storage bucket `product-assets` (10 MB per file limit, allowed MIME types: JPEG, PNG, WebP, AVIF). Hardened Storage RLS policy (`010_storage_policies.sql`) restricting image uploads exclusively to active staff (`content`, or `owner`/`admin` with TOTP MFA).
- **Foundation / Placeholder:** Storefront currently uses basic `<img>` tags pointing to Supabase Storage.
- **Still Needs Development:** Next.js `<Image>` component optimization with blur placeholders, high-resolution zoom viewer on PDP, and drag-and-drop uploader in Admin.
- **Credentials Needed:** Supabase Storage access keys (configured).
- **How to Test:** Run the integration test suite: `node tests/integration/storage-rls.live.mjs`.

---

### 3.5 Product Sizes, Colors & Variant Matrix
- **Already Implemented:** Database table `product_variants` storing SKU, size (`S`, `M`, `L`, `XL`, `XXL`), colour, fit, price in paise, compare-at price, active status, weight in grams. Client-side selection logic on PDP.
- **Foundation / Placeholder:** Size guide is static text.
- **Still Needs Development:** Interactive size selector drawer on PDP with detailed garment measurements (chest, length, sleeve) and Admin variant generation matrix.
- **Credentials Needed:** None.
- **How to Test:** Run Vitest unit tests: `pnpm test:run apps/web/tests/unit/inventory-rules.test.ts`.

---

### 3.6 Product Search & Filters
- **Already Implemented:** Route `/search` capturing keyword parameter. PostgreSQL `pg_trgm` extension enabled in database migration `001_extensions_and_enums.sql`.
- **Foundation / Placeholder:** `/search` page does not execute any database query; returns static text.
- **Still Needs Development:** PostgreSQL full-text search query using trigrams across `products.name` and `products.description`. Storefront search modal and multi-facet sidebar filters (Size, Fit, Color, Price Range) on collection pages.
- **Credentials Needed:** None.
- **How to Test:** Execute test SQL search query `SELECT * FROM products WHERE name ILIKE '%hoodie%'`.

---

### 3.7 Shopping Cart
- **Already Implemented:** Database tables `carts` and `cart_items`. Server-authoritative API `POST /api/cart/add` that snapshots current server prices, checks product status, enforces rate limits via Upstash Redis, and prevents client-side price tampering.
- **Foundation / Placeholder:** The customer-facing `/cart` page is a placeholder. **Guest sessions fail** because `ph_session` cookie is not auto-assigned on arrival.
- **Still Needs Development:**
  1. Middleware cookie injector to assign a cryptographically signed `ph_session` UUID cookie to any guest visitor.
  2. Slide-over cart drawer component accessible from every page.
  3. Interactive Cart Page with quantity steppers, item removal, and coupon code input.
- **Credentials Needed:** Upstash Redis credentials for cart rate limiting (configured).
- **How to Test:** Send `POST /api/cart/add` with valid payload and session cookie; verify row in `cart_items`.

---

### 3.8 Inventory & Stock Reservation
- **Already Implemented:** **Bank-grade implementation.** PostgreSQL stored procedures `reserve_inventory`, `consume_reservation`, `release_reservation`, and `cleanup_expired_reservations` in `008_atomic_inventory_functions.sql`. Uses `SELECT FOR UPDATE` row locks to prevent race conditions during drops. Automatically expires uncompleted reservations after 15 minutes.
- **Foundation / Placeholder:** Admin UI to manually adjust balances.
- **Still Needs Development:** Scheduled background cron job to invoke `cleanup_expired_reservations()` every 5 minutes (via BullMQ or Supabase pg_cron).
- **Credentials Needed:** None (runs in PostgreSQL).
- **How to Test:** Run the concurrency load test: `k6 run tests/load/inventory-concurrency.js`.

---

### 3.9 Checkout Flow
- **Already Implemented:** Endpoint `POST /api/checkout/begin` with:
  - User authentication and account verification.
  - Redis rate limiting per user.
  - Idempotency key handling (prevents duplicate orders on double-click).
  - IDOR cart ownership verification.
  - Server-side authoritative price and GST calculation.
  - Atomic inventory reservation.
  - Razorpay order creation.
  - Transactional order and payment record insertion.
- **Foundation / Placeholder:** Customer-facing checkout UI page does not exist.
- **Still Needs Development:** Multi-step checkout screen (Step 1: Delivery Address & Phone; Step 2: Shipping Method; Step 3: Order Review & Coupon; Step 4: Razorpay Payment Launch).
- **Credentials Needed:** Razorpay Test Key ID & Secret (configured in `.env.local`).
- **How to Test:** Call `POST /api/checkout/begin` via API client; verify order in `orders` and order in Razorpay Dashboard.

---

### 3.10 Razorpay Payment Creation & Verification
- **Already Implemented:** Server adapter `apps/web/lib/payments/razorpay.ts` and verification endpoint `POST /api/checkout/verify`. Strict verification rules: never trust browser status; verify HMAC SHA-256 signature using `crypto.timingSafeEqual`; fetch canonical payment status from Razorpay API; verify payment order ID and amount match internal order.
- **Foundation / Placeholder:** Browser checkout modal integration.
- **Still Needs Development:** Client-side Razorpay Standard Checkout SDK loader (`Checkout.js`), opening the native Razorpay modal (UPI, Google Pay, PhonePe, Cards, NetBanking).
- **Credentials Needed:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.
- **How to Test:** Run unit tests: `pnpm test:run apps/web/tests/unit/razorpay-verify.test.ts`.

---

### 3.11 Payment Webhooks
- **Already Implemented:** Production-ready webhook receiver at `POST /api/webhooks/razorpay`:
  - Reads raw buffer bytes before JSON parsing for signature verification.
  - Verifies HMAC signature using `RAZORPAY_WEBHOOK_SECRET`.
  - Deduplicates events using `provider_event_id` in `payment_events` table (idempotent).
  - Outbox pattern: persists event metadata before acknowledging with HTTP 200.
  - Handles `payment.captured`, `order.paid`, and `payment.failed`.
  - Automatically marks internal order as `paid` and consumes inventory reservations.
- **Foundation / Placeholder:** Async processing queue.
- **Still Needs Development:** Enqueue webhook processing into BullMQ worker for extreme peak-load decoupling during drops.
- **Credentials Needed:** `RAZORPAY_WEBHOOK_SECRET`.
- **How to Test:** Trigger mock Razorpay webhook using Razorpay CLI or Postman with HMAC signature.

---

### 3.12 Order Creation & Status Lifecycle
- **Already Implemented:** Robust state machine defined across PostgreSQL enums:
  - Order status: `pending_payment` $\rightarrow$ `paid` $\rightarrow$ `processing` $\rightarrow$ `fulfilled` $\rightarrow$ `cancelled` $\rightarrow$ `refunded`.
  - Unique human-readable order number generator: `generate_order_number()` yielding `PH-YYYYMMDD-XXXX`.
  - Immutable snapshots of SKU, product name, and unit prices inside `order_items`.
- **Foundation / Placeholder:** Customer-facing order invoice PDF.
- **Still Needs Development:** Automated invoice generation (GST tax invoice PDF) and automated order cancellation when unpaid after 30 minutes.
- **Credentials Needed:** None.
- **How to Test:** Place order via checkout API and observe state transitions in `orders` table.

---

### 3.13 Shiprocket Shipping Integration
- **Already Implemented:** Server adapter `apps/web/lib/shipping/shiprocket.ts`:
  - Automated 24-hour JWT auth token management cached in Redis.
  - `checkServiceability()` by pickup/delivery pincode and weight.
  - `createShiprocketOrder()` for forward shipments.
  - `createShipment()` and AWB assignment.
  - `generateLabel()` shipping label PDF fetcher.
  - `cancelShiprocketOrder()` and `createReturnOrder()`.
- **Foundation / Placeholder:** These adapter functions are not yet called by any route or UI button.
- **Still Needs Development:**
  1. Real-time pincode serviceability check on PDP and checkout.
  2. Background job (or Admin button) to send paid orders to Shiprocket, generate AWB, and store tracking number in `shipments`.
- **Credentials Needed:** `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`.
- **How to Test:** Call `checkServiceability` in an isolated integration script with test Indian pincodes (e.g., 110001 to 400001).

---

### 3.14 Tracking & Delivery Updates
- **Already Implemented:** Webhook receiver at `POST /api/webhooks/shiprocket`:
  - Verifies HMAC signature using `SHIPROCKET_WEBHOOK_SECRET`.
  - Maps Shiprocket statuses (`Shipped`, `In Transit`, `Out For Delivery`, `Delivered`, `RTO`) to internal `shipments.status`.
  - Records timestamp and updates shipment tracking events JSON.
- **Foundation / Placeholder:** Customer tracking UI.
- **Still Needs Development:** Visual delivery progress bar on the customer order details page (`/account/orders/[number]`) and automated SMS/email delivery alerts.
- **Credentials Needed:** `SHIPROCKET_WEBHOOK_SECRET`.
- **How to Test:** Send mock Shiprocket webhook payload to `/api/webhooks/shiprocket`.

---

### 3.15 Returns, Exchanges & Refunds
- **Already Implemented:** Database tables `returns` and `refunds` linked to orders and payments. RLS policies ensuring customers can only view their own returns. Razorpay refund initiation logic in adapter.
- **Foundation / Placeholder:** Customer return request workflow.
- **Still Needs Development:**
  1. Customer "Request Return / Exchange" button on delivered orders within 7 days.
  2. Admin return approval/rejection screen.
  3. Reverse pickup booking via Shiprocket.
  4. Automated Razorpay refund trigger upon warehouse quality check pass.
- **Credentials Needed:** Razorpay API keys, Shiprocket credentials.
- **How to Test:** Execute test return SQL insertion; verify status constraints.

---

### 3.16 Reviews & Ratings
- **Already Implemented:** Database table `reviews` with star rating (1 to 5), title, body, and verified purchase flag (`is_verified_buyer`). Security trigger `guard_customer_review_update` preventing customers from modifying review verification status.
- **Foundation / Placeholder:** Storefront reviews UI.
- **Still Needs Development:** Review submission form on customer order page, star rating breakdown on PDP, and image upload for customer photos.
- **Credentials Needed:** None.
- **How to Test:** Attempt to insert review as non-buyer; verify validation triggers.

---

### 3.17 Customer Wishlist
- **Already Implemented:** Database table `wishlists` with unique constraint `(user_id, product_id, variant_id)`. RLS policies for customer ownership. Read query on `/account/wishlist`.
- **Foundation / Placeholder:** Interactive wishlist buttons.
- **Still Needs Development:** Floating heart icon on product cards and PDP to toggle wishlist status, updating the database via Server Action or API route.
- **Credentials Needed:** None.
- **How to Test:** Test SQL insert into `wishlists`; browse `/account/wishlist`.

---

### 3.18 SCAN YOUR STORY (Core Innovation)
- **Already Implemented:** Complete database architecture:
  - `designs`: Canonical artwork master records, story title, artist credit, description.
  - `design_descriptors`: Binary image feature vectors and descriptors for computer vision matching.
  - `physical_items`: Unique garment records with serial numbers, batch numbers, manufacture dates, and claim status.
  - `stories`: Customer-owned memories, text content, image keys, visibility (`private`, `unlisted`, `public`).
  - Stored procedure `get_story_by_share_token()` allowing unlisted story viewing via cryptographically signed tokens without opening RLS loopholes.
  - Private Supabase Storage bucket `customer-memories` with strict ownership RLS policies.
- **Foundation / Placeholder:** Camera scanner page (`/scan`) and story editor.
- **Still Needs Development:**
  1. Client-side camera scanner using OpenCV.js or QR-code reader for garment recognition.
  2. Garment ownership claiming flow (associates customer account with `physical_items.owner_id`).
  3. Multimedia story creator (customers upload photos and memories of wearing the piece to `customer-memories`).
  4. Public/unlisted story viewer screen.
- **Credentials Needed:** Supabase Storage keys (configured).
- **How to Test:** Run `tests/integration/storage-rls.live.mjs` verifying private bucket isolation.

---

### 3.19 Email Notifications (Resend)
- **Already Implemented:** Email adapter `apps/web/lib/email/templates.ts` using the Resend SDK. Includes pre-built HTML email templates for:
  - Order Confirmation (with itemized pricing, GST breakdown, and delivery estimate).
  - Shipping Dispatch Update (with AWB number, courier partner, and tracking link).
  - Refund Initiated Notification (with refund amount and expected bank credit window).
- **Foundation / Placeholder:** Background execution.
- **Still Needs Development:** Triggering these email functions automatically upon payment confirmation and shipment dispatch (via BullMQ worker or direct invocation).
- **Credentials Needed:** `RESEND_API_KEY`, verified custom domain in Resend (`primhood.in`).
- **How to Test:** Run an isolated test script invoking `sendOrderConfirmedEmail` with a verified recipient email.

---

### 3.20 Admin Permissions, Security & Auditing
- **Already Implemented:** **Enterprise-grade security:**
  - 8 distinct administrative roles: `owner`, `admin`, `inventory`, `fulfilment`, `support`, `content`, `finance`, `analyst`.
  - Central permission checker: `hasPermission(role, permission)`.
  - TOTP Two-Factor Authentication requirement strictly enforced on privileged roles before accessing `/admin/*`.
  - Immutable, INSERT-only ledger `audit_logs` tracking every administrative, inventory, and payment action.
  - Content Security Policy (CSP), Strict-Transport-Security, X-Frame-Options: DENY, and X-Content-Type-Options: nosniff headers.
- **Foundation / Placeholder:** Session expiration configuration.
- **Still Needs Development:** Automated admin session inactivity timeout (15 minutes).
- **Credentials Needed:** None.
- **How to Test:** Run RBAC unit tests: `pnpm test:run apps/web/tests/unit/rbac.test.ts`.

---

# PART 4 — DATABASE AND INTEGRATION STATUS

### 4.1 Database Table Groups & Architecture
The database consists of **31 tables** divided into 6 core business domains:

```mermaid
erDiagram
    users ||--o{ user_roles : "assigned"
    users ||--o{ addresses : "saves"
    users ||--o{ orders : "places"
    users ||--o{ carts : "owns"
    users ||--o{ stories : "authors"
    
    products ||--o{ product_variants : "has"
    products ||--o{ product_media : "displays"
    products ||--o{ product_collections : "belongs_to"
    collections ||--o{ product_collections : "groups"
    
    product_variants ||--o{ inventory_balances : "tracked_at"
    product_variants ||--o{ inventory_reservations : "held_by"
    product_variants ||--o{ inventory_movements : "audited_by"
    
    orders ||--o{ order_items : "contains"
    orders ||--o{ payments : "paid_via"
    orders ||--o{ shipments : "shipped_via"
    orders ||--o{ returns : "returned_via"
    
    designs ||--o{ physical_items : "produces"
    physical_items ||--o{ stories : "unlocks"
    stories ||--o{ story_reports : "moderated_by"
```

1. **User Identity & Roles (3 tables):**
   - `users`: Core customer and staff profile table synchronized with `auth.users`.
   - `user_roles`: Role assignment table (`owner`, `admin`, etc.). Protected by RLS so no user can elevate their own role.
   - `addresses`: Saved delivery addresses with Indian postal standards.
2. **Product Catalogue & Media (5 tables):**
   - `collections`: Curated seasonal drops and product groupings.
   - `products`: Master product catalog with GST categories, brand, and return policy refs.
   - `product_collections`: Many-to-many join table for product and collection relationships.
   - `product_variants`: Size, color, SKU, fit, pricing (paise), and weight.
   - `product_media`: Media storage keys, alt text, display order, and variant associations.
3. **Inventory & Warehouse Control (4 tables):**
   - `inventory_locations`: Physical warehouses or fulfillment centers.
   - `inventory_balances`: Real-time stock levels (`on_hand`, `reserved`, `safety_stock`).
   - `inventory_reservations`: Time-locked stock reservations for checkouts in progress.
   - `inventory_movements`: Immutable stock ledger recording every addition, deduction, and transfer.
4. **Commerce, Orders & Payments (9 tables):**
   - `carts` & `cart_items`: Active shopping baskets with server price snapshots.
   - `orders` & `order_items`: Confirmed customer orders with immutable financial snapshots.
   - `coupons` & `coupon_usages`: Promotional discount codes and customer redemption tracking.
   - `payments`: Razorpay transaction records, payment status, and gateway fees.
   - `payment_events`: Idempotent audit ledger of incoming Razorpay webhook payloads.
   - `refunds`: Refund tracking linked to orders and Razorpay refund IDs.
5. **Logistics & Fulfilment (2 tables):**
   - `shipments`: Courier data, Shiprocket order IDs, AWB tracking numbers, and live tracking events.
   - `returns`: Return requests, reverse pickup AWBs, inspection status, and refund triggers.
6. **"SCAN YOUR STORY" Innovation & Moderation (5 tables):**
   - `designs`: Master artwork catalog and narrative metadata.
   - `design_descriptors`: Computer vision descriptors for camera recognition.
   - `physical_items`: Unique garment instances linked to specific DTF prints and serials.
   - `stories`: Customer memories, text, media keys, and visibility settings.
   - `story_reports`: Content moderation reporting queue.
7. **Compliance & Audit (3 tables):**
   - `audit_logs`: Immutable, INSERT-only ledger for all privileged operations.
   - `reviews`: Customer ratings and reviews with verified buyer enforcement.
   - `wishlists`: Customer product bookmarks.

---

### 4.2 Storage Buckets & Policies
- **`product-assets` (Public CDN Bucket):**
  - **Purpose:** Public garment photography, lookbook banners, and collection covers.
  - **Read:** Unrestricted public read access via Supabase CDN.
  - **Write / Delete:** Restricted by `010_storage_policies.sql` to authenticated staff with `content` role, or `owner`/`admin` with verified TOTP MFA (`aal2`). Path traversal (`..`) is strictly blocked.
- **`customer-memories` (Private Bucket):**
  - **Purpose:** Customer photos and multimedia uploaded to "SCAN YOUR STORY".
  - **Read:** Owner-only access (`auth.uid() = first_folder_id`).
  - **Write:** Owner-only upload (`upsert: false` to prevent file overwrites).
  - **Public / Unlisted Viewing:** Bypasses browser client RLS by using server-generated short-lived signed URLs (`createAdminClient()`) after validating story share tokens.

---

### 4.3 Supabase Cloud Connection Status
- **Remote Project ID:** `clirvhfrekiqanjhpkge`
- **Region:** `ap-south-1` (Mumbai, India) — ensures sub-20ms database latency across India.
- **Applied Migrations:** All 10 migrations (`001` through `010`) are verified and pushed to the remote Supabase database.
- **Connection Mode:** Production uses pooled connections via Supavisor (transaction pooler) to handle drop-day traffic spikes.

---

### 4.4 Third-Party Integrations Summary

| Integration | Provider | Environment / Mode | Configuration Status | Operational Readiness |
|---|---|---|---|---|
| **Payments** | Razorpay | Test Mode Configured | Keys in `.env.local` | Backend complete; needs frontend modal SDK |
| **Logistics** | Shiprocket | API v2 Adapter Ready | Adapter implemented | Needs production credentials & queue wiring |
| **Cache / Rate Limit** | Upstash Redis | REST + TCP Configured | Client lazy-initialized | Active in dev fallback; needs production URLs |
| **Job Queues** | BullMQ | Redis TCP Configured | Queue definitions ready | Needs background worker process |
| **Email** | Resend | SDK Adapter Ready | Templates built | Needs production API key & domain DNS |
| **Monitoring** | Sentry | Next.js SDK Configured | Instrumentation active | Ready for DSN configuration |

---

# PART 5 — CUSTOMER WEBSITE DESIGN RECOMMENDATIONS

To become India's leading streetwear destination, PRIME.HOOD must look and feel like an elite, international luxury streetwear platform (such as Fear of God, Represent, or Kith), infused with bold Indian identity.

### 5.1 Design Philosophy: "Dark Luxury Minimal Streetwear"
- **Color Palette:**
  - Background: Pure Black (`#000000`) and Deep Zinc (`#09090B`).
  - Card & Container Surfaces: Subdued Dark Graphite (`#121214`) with hairline borders (`#27272A`).
  - Primary Typography: Pure White (`#FFFFFF`) with secondary text in Muted Zinc (`#A1A1AA`).
  - Accent Color: High-voltage Electric Amber (`#F59E0B`) or Bone White (`#F4F4F5`) used sparingly for drop tags and stock badges.
- **Typography:**
  - Headlines: Ultra-bold, tight-tracking grotesque sans-serif (e.g., *Syne*, *Clash Display*, or *Inter Black*) in all-caps for collection drops.
  - Body & Specs: Crisp, highly readable monospace/sans-serif hybrid (e.g., *Geist Sans*, *JetBrains Mono* for SKUs and garment dimensions).

---

### 5.2 Responsive Layout Architecture

```
+----------------------------------------------------------------------------------------------------+
|                                    RESPONSIVE BREAKPOINT GUIDE                                     |
+-------------------+--------------------+-----------------------------------------------------------+
| Device Type       | Viewport Width     | Layout Adaptations                                        |
+-------------------+--------------------+-----------------------------------------------------------+
| Mobile Phone      | 375px – 430px      | Single-column cards, sticky bottom "Add to Bag" bar,       |
|                   |                    | full-screen slide-over menu & cart drawers, swipe gallery |
| Tablet            | 768px – 1024px     | 2-column product grids, collapsible filter drawer,        |
|                   |                    | 50/50 split PDP screen, compact navigation                |
| Desktop / Laptop  | 1280px – 1920px+   | 4-column product grids, sticky buy box on PDP,            |
|                   |                    | dual-column editorial lookbooks, mega-menu dropdowns      |
+-------------------+--------------------+-----------------------------------------------------------+
```

---

### 5.3 Detailed Specifications for 13 Customer Sections

#### 1. Global Navigation Header & Announcement Bar
- **Announcement Bar:** Top black banner with scrolling ticker: *"Free Express Shipping Across India on Orders Above ₹499"*, *"All Drops Tailored in 400 GSM Heavyweight Terry"*, *"Scan Your Story Tech Built In"*.
- **Header:** Sticky with background blur (`backdrop-blur-md bg-black/80`). Left: Minimalist category links (`Drops`, `Collections`, `Oversized Tees`, `Hoodies`, `Scan Your Story`). Center: Bold `PRIME.HOOD` wordmark. Right: Currency selector (`INR ₹`), Quick Search icon (opens Cmd+K search modal), Wishlist heart icon, Customer Account icon, and Shopping Bag counter badge.
- **Mobile Menu Drawer:** Full-height slide-over drawer featuring drop lookbook links, size guide, customer support WhatsApp button, and social links.

#### 2. Hero Drop & Campaign Video Section
- **Visuals:** Full-bleed 90vh cinematic video background or high-contrast editorial photography carousel showcasing the latest drop in motion.
- **Typography & CTAs:** Bold all-caps drop title (*"ORIGINS // HEAVYWEIGHT COLLECTION"*), release edition details (*"400 GSM · Limited to 200 Pieces"*), primary CTA `EXPLORE DROP` and secondary CTA `SCAN YOUR STORY`.

#### 3. Curated Streetwear Drops & Trending Grid
- **Layout:** 4-column desktop / 2-column mobile asymmetric product grid.
- **Product Card Features:**
  - High-res cover image that smoothly switches to the on-model back view on hover.
  - Subtle top badges: *"LIMITED EDITION"*, *"FEW PIECES LEFT"*, or *"NEW DROP"*.
  - Garment title, fit classification (*"Boxy Oversized"*), and price (`₹X,XXX`).
  - Quick-add size pill selector directly on hover without leaving the page.

#### 4. Interactive "SCAN YOUR STORY" Brand Showcase
- **Purpose:** Visually communicate the brand's unique technology to first-time shoppers.
- **Design:** Interactive 3-step animated section:
  1. *The Garment:* Premium DTF-printed artwork on custom heavy cotton.
  2. *The Scan:* Point your phone camera at the artwork on your chest or back.
  3. *The Unlock:* Access your digital garment passport, artist origin narrative, and upload your personal memories.
- **Call-to-Action:** `TRY DEMO SCANNER` linking directly to `/scan`.

#### 5. Category Showcase & Lookbook Strip
- **Layout:** Horizontal full-width swipeable cards featuring high-fashion editorial imagery for core silhouettes: *Heavyweight Hoodies*, *Oversized Tees*, *Acid Wash*, *Streetwear Pants*.

#### 6. Product Detail Experience (PDP Overhaul)
- **Left Column (Media Gallery):** Sticky vertical gallery with full-resolution imagery, detailed garment close-ups (collar ribbing, DTF print texture, hem tag), and customer fit videos. Includes pinch-to-zoom on mobile and lightbox on desktop.
- **Right Column (Sticky Buy Box):**
  - Brand header and garment name in bold typography.
  - Price display (`₹X,XXX`) with GST inclusion note and EMI breakdown (e.g., *"Or 3 interest-free payments of ₹XXX with UPI"*).
  - Colorway selector with clean visual swatches.
  - Size selector pills (`S`, `M`, `L`, `XL`, `XXL`) with instant stock indicators (*"Only 2 left"*, *"Sold Out"*).
  - Dynamic Size Guide trigger opening an interactive drawer with model specs (*"Model is 6'1" wearing size L for an oversized fit"*).
  - Indian Pincode Delivery Estimator: Input box with instant feedback (*"Delivers to Mumbai 400001 in 2-3 business days via Shiprocket Express"*).
  - Big bold black-and-white `ADD TO BAG` CTA button.

#### 7. Slide-Over Cart Drawer & Dedicated Bag Page
- **Mini-Cart Drawer:** Opens smoothly from the right on any add-to-cart action.
- **Features:** Free shipping threshold progress bar (*"Add ₹199 more for Free Express Shipping"*), itemized list with size/color change options, quantity stepper, coupon code input, and one-click `PROCEED TO CHECKOUT` button.

#### 8. Frictionless Multi-Step Checkout
- **Design:** Clean, distraction-free checkout layout with brand header and SSL security seals.
- **Step 1 (Contact & Shipping):** Customer email/phone for tracking notifications, saved address selection, or new address form with instant pincode auto-fill.
- **Step 2 (Shipping Method):** Express Shipping (Shiprocket surface/air options).
- **Step 3 (Payment):** Total order summary with itemized GST (HSN 6109 / 6101 compliant). Launches the native Razorpay modal supporting instant UPI apps (GPay, PhonePe, Paytm), Credit/Debit Cards, and NetBanking.

#### 9. Order Confirmation & Live Tracking Screen
- **Design:** Celebration screen displaying verified order number (`PH-YYYYMMDD-XXXX`), order summary, estimated delivery date, and live tracking map link.
- **Story Teaser:** Special invitation card: *"While your piece is being packed, see the digital story awaiting your scan"*.

#### 10. Customer Account Dashboard
- **Design:** Tabbed dashboard layout:
  - `My Orders`: Active order tracking status card, past order history, invoice download.
  - `Saved Addresses`: Clean cards with "Set as Default" and "Edit" options.
  - `My Stories`: Digital closet showing 3D digital cards of claimed garments.
  - `Security`: Change password and manage TOTP two-factor authentication.

#### 11. "Scan Your Story" Mobile Scanner Interface
- **Design:** Native app-like full-screen camera viewfinder with a luxury targeting box, low-light torch toggle, and fallback QR scanner. On recognition, triggers a cinematic card flip revealing the garment's unique digital story.

#### 12. Brand Story / About Us Page
- **Design:** Editorial fashion manifesto explaining the PRIME.HOOD philosophy: Indian manufacturing excellence, 400 GSM custom-milled fabrics, sustainable DTF printing, and the digital bridge between physical apparel and digital memories.

#### 13. High-Conversion Global Footer
- **Design:** Four-column dark footer:
  - Column 1: Brand mission statement and social links (Instagram, YouTube, Discord).
  - Column 2: Shop navigation (Drops, Hoodies, Tees, Accessories, Lookbook).
  - Column 3: Customer Care (Contact Us, Track Order, Shipping Policy, Returns & Exchanges, Size Guide).
  - Column 4: Drop Alert Newsletter (Email input for exclusive drop access).
  - Bottom Bar: Indian compliance text, Razorpay secure badge, copyright, and links to Privacy and Terms.

---

# PART 6 — ADMIN PANEL DESIGN RECOMMENDATIONS

The administrative panel must give the PRIME.HOOD operations team full control over inventory, drops, orders, shipping, and customer service.

### 6.1 Layout & Navigation
- **Theme:** Professional dark administrative workspace (`bg-zinc-950`).
- **Sidebar:** Collapsible left sidebar with role-aware navigation and active page highlighting.
- **Command Bar (Global Search):** Quick shortcut (`Cmd+K` / `Ctrl+K`) to jump directly to any order number, customer email, or product SKU.
- **Breadcrumb Header:** Shows current module path, active staff profile, role badge, and instant Sign Out button.

---

### 6.2 Specifications for Key Admin Modules

#### 1. Product & Drop Management (`/admin/products`)
- **Product Table:** Searchable list displaying thumbnail, product title, category, price, total stock across variants, and status toggle (`Draft`, `Active`, `Archived`).
- **Creation & Edit Drawer:**
  - Basic Details: Title, auto-slug generator, brand, rich-text garment story, HSN code, GST rate selector (5% for $\le ₹1,000$, 12% for $> ₹1,000$).
  - Variant Matrix Generator: Quickly generate size $\times$ color permutations with individual SKUs, prices, and safety stock.
  - Direct Media Uploader: Drag-and-drop multiple images directly into `product-assets` storage bucket with drag-to-reorder thumbnail sorting.

#### 2. Inventory Control & Warehouse Hub (`/admin/inventory`)
- **Stock Grid:** Real-time visibility into every SKU:
  - Columns: SKU, Product Name, Size, Color, On Hand, Reserved (Held in Checkouts), Safety Stock, Available-to-Sell (ATS).
  - Color-coded badges: Green (Healthy), Yellow (Low Stock $\le$ Safety Stock), Red (Out of Stock).
- **Stock Movement Modal:** Add or deduct inventory with mandatory selection of audit reason (`Restock Shipment`, `Damaged / Defect`, `Customer Return`, `Manual Audit Correction`).
- **Active Reservations Inspector:** View active 15-minute checkout locks and release stuck reservations manually.

#### 3. Order & Fulfilment Console (`/admin/orders`)
- **Order Pipeline View:** Tabbed order statuses: `All`, `Pending Payment`, `Awaiting Dispatch`, `Shipped`, `Delivered`, `Cancelled / Returned`.
- **Order Detail Screen:**
  - Complete line item details, customer delivery address, contact phone, and payment transaction IDs.
  - **One-Click Shiprocket Dispatch:** Button to automatically book shipment, assign courier, generate AWB, and download PDF shipping label.
  - Tracking Timeline: Real-time display of courier checkpoints.

#### 4. Customer CRM (`/admin/customers`)
- **Customer List:** Searchable table with total lifetime orders, gross spend in INR, registration date, and account status.
- **Customer Profile View:** Order history timeline, saved shipping addresses, claimed stories, and internal staff support notes.

#### 5. Promotion & Discount Engine (`/admin/promotions`)
- **Coupon Manager:** Table of active promo codes, redemptions, and total discount value granted.
- **Coupon Builder:** Create code (e.g., `DROP10`), discount type (`Percentage` or `Fixed Amount`), minimum cart subtotal, usage limit per customer, total maximum redemptions, and active date range.

#### 6. SCAN YOUR STORY Moderation & Item Registry (`/admin/stories`)
- **Item Registry:** Generate batch serial numbers for garments and link them to artwork designs before factory printing.
- **Moderation Queue:** Grid of customer-submitted story photos and text; staff can approve, reject, or flag content to maintain brand prestige.

#### 7. Staff & RBAC Security Console (`/admin/staff`)
- **Staff Directory:** Displays team members, assigned roles, and MFA enrollment status.
- **Invite Staff Modal:** Send email invite with pre-assigned role.
- **Security Policy:** Automatic enforcement of TOTP MFA for any administrative actions involving finance, orders, or stock.

#### 8. Financial Reports & GST Export (`/admin/reports`)
- **GST Report Generator:** One-click monthly CSV export formatted specifically for Indian GST filing (GSTR-1 format), showing HSN, taxable values, IGST, CGST, and SGST.
- **Sales & Settlements:** Daily breakdown of gross sales, Razorpay gateway fees, shipping costs, and net settlement amounts.

---

# PART 7 — COMPLETE 10-PHASE PENDING WORK ROADMAP

A structured implementation roadmap to take PRIME.HOOD from its current foundation state to a fully production-ready e-commerce store.

```
+----------------------------------------------------------------------------------------------------+
|                                    10-PHASE IMPLEMENTATION ROADMAP                                 |
+---------+------------------------------------------+-----------------------+-----------------------+
| Phase   | Focus Area                               | Primary Deliverable   | Target Timeline       |
+---------+------------------------------------------+-----------------------+-----------------------+
| Phase 1 | Storefront UI Foundation & Global Layout | Header, Footer, Theme | Sprint 2 (Days 1–3)   |
| Phase 2 | Product Discovery, PLP & PDP Overhaul    | Catalog, Filters, PDP | Sprint 2 (Days 4–7)   |
| Phase 3 | Customer Account Portal & Address CRUD   | Account Hub, Address  | Sprint 3 (Days 1–5)   |
| Phase 4 | Shopping Cart Engine & Drawer            | Bag Drawer, Guest Fix | Sprint 4 (Days 1–4)   |
| Phase 5 | Checkout UI & Razorpay Gateway Frontend  | Multi-step Checkout   | Sprint 5 (Days 1–5)   |
| Phase 6 | Shiprocket Fulfillment & AWB Pipeline    | Shipping Integration  | Sprint 6 (Days 1–5)   |
| Phase 7 | SCAN YOUR STORY Scanner & Story Editor   | Camera Scanner, Stories| Sprint 7 (Days 1–6)  |
| Phase 8 | Operational Admin Panel Buildout         | Full Admin UI & Forms | Sprint 8 (Days 1–7)   |
| Phase 9 | Background Queues & Notifications        | BullMQ, Resend Emails | Sprint 8 (Days 8–10)  |
| Phase 10| Testing, Performance & Production Launch | Load Test, Go-Live    | Launch Prep (Days 1–5)|
+---------+------------------------------------------+-----------------------+-----------------------+
```

---

### Phase 1: Storefront UI Foundation & Global Layout
- **Goal:** Transform the raw wireframe into a cohesive luxury streetwear brand shell.
- **Deliverables:**
  1. Sticky navigation header with blur backdrop, brand wordmark, category navigation, and quick-action icons.
  2. Mobile slide-over navigation drawer.
  3. Global announcement banner ticker with promotions and shipping rules.
  4. Luxury dark-mode global footer with legal links, newsletter capture, and Indian compliance notices.
  5. Homepage overhaul: Hero drop banner, collection lookbook grid, and brand feature story strip.
- **Dependencies:** None (uses existing Tailwind and Next.js setup).
- **Verification Criteria:** Homepage, collections, and policies share a consistent global header and footer across mobile and desktop.

---

### Phase 2: Product Discovery, Catalogue & PDP Overhaul
- **Goal:** Enable customers to effortlessly browse drops, filter garments, and inspect product details.
- **Deliverables:**
  1. Collection detail page (`/collections/[slug]`) multi-facet filtering (Size, Fit, Color, Price) and sorting dropdown.
  2. Live database search query using PostgreSQL `pg_trgm` fuzzy matching on `/search`.
  3. PDP layout overhaul: High-resolution vertical image gallery with zoom, dynamic colorway switcher, size guide drawer with measurements, and Indian pincode delivery estimator.
- **Dependencies:** Phase 1 layout.
- **Verification Criteria:** User can filter hoodies by size "L", sort by price, select a color on PDP, and view updated stock indicators.

---

### Phase 3: Customer Account Portal & Address Management
- **Goal:** Provide customers with full self-service over their orders, addresses, and profile.
- **Deliverables:**
  1. Address creation, edit, and delete modal on `/account/addresses` with 6-digit Indian PIN code auto-fill.
  2. Profile edit screen allowing customers to update name and phone number.
  3. Interactive order details view with item summaries and downloadable receipt.
  4. Wishlist interactive toggle on product cards.
- **Dependencies:** Supabase Auth session.
- **Verification Criteria:** Customer can add a Mumbai address, mark it as default, and see it persist across sessions.

---

### Phase 4: Shopping Cart Engine & Slide-Over Drawer
- **Goal:** Seamless cart management with guest session continuity.
- **Deliverables:**
  1. Middleware cookie injector ensuring every guest visitor receives a secure `ph_session` cookie.
  2. Slide-over Mini-Cart Drawer opening smoothly on any add-to-cart action.
  3. Full `/cart` page with line-item quantity steppers, item removal, and free shipping progress meter.
  4. Coupon code validation input connecting to the `coupons` database table.
- **Dependencies:** Phase 2 PDP.
- **Verification Criteria:** A guest visitor can add an item to bag, navigate between pages without losing items, apply a coupon code, and see the correct discounted total.

---

### Phase 5: Production Checkout & Razorpay Integration
- **Goal:** Convert cart items into paid orders via Razorpay.
- **Deliverables:**
  1. Multi-step checkout screen (`/checkout`) with address selector, delivery speed, and order summary.
  2. Razorpay Standard Checkout SDK client integration launching native payment modal.
  3. Real-time verification handling connecting to `/api/checkout/verify`.
  4. Order success celebration screen with order confirmation number.
- **Dependencies:** Phase 4 cart and Razorpay Test Mode keys.
- **Verification Criteria:** Completing a test checkout creates an order in `orders`, an atomic reservation in `inventory_reservations`, and a successful payment in Razorpay Dashboard.

---

### Phase 6: Shiprocket Logistics & Fulfilment Pipeline
- **Goal:** Automate courier assignment, AWB generation, and delivery tracking across India.
- **Deliverables:**
  1. Pincode serviceability check during checkout to display accurate delivery windows.
  2. Automated shipment creation upon order payment.
  3. AWB number assignment and shipping label PDF generation.
  4. Customer order tracking timeline on `/account/orders/[number]`.
- **Dependencies:** Phase 5 paid orders and Shiprocket credentials.
- **Verification Criteria:** Marking an order paid books the shipment on Shiprocket and returns an AWB number.

---

### Phase 7: SCAN YOUR STORY Digital Experience
- **Goal:** Activate the brand's signature garment scanning technology.
- **Deliverables:**
  1. WebRTC camera scanner on `/scan` with artwork detection and QR code fallback.
  2. Garment claim flow linking the customer's account to the garment's `physical_items` record.
  3. Story memory editor allowing customers to upload personal photos to the private `customer-memories` bucket.
  4. Unlisted story viewer using secure signed token URLs.
- **Dependencies:** Supabase Storage `customer-memories` bucket.
- **Verification Criteria:** Scanning a sample QR code unlocks the story view and allows uploading a memory photo.

---

### Phase 8: Operational Admin Panel Buildout
- **Goal:** Replace administrative placeholder stubs with operational data tables and management forms.
- **Deliverables:**
  1. Products Management: Product table, variant generator, and media uploader.
  2. Inventory Control: Stock balance table with inline adjustments and audit reason logging.
  3. Order Fulfillment: Order processing console with one-click Shiprocket label printing.
  4. Customer CRM: Customer profile view with order timeline and support notes.
  5. Promotions: Coupon creation form with usage limits and discount rules.
  6. Staff Console: Staff invitation and role modification modal.
- **Dependencies:** Admin layout and RBAC gate.
- **Verification Criteria:** Staff can create a new product, generate SKUs, adjust inventory, and view the update reflected immediately on the live storefront.

---

### Phase 9: Automated Background Queues, Notifications & Reconciliation
- **Goal:** Ensure system reliability during traffic surges and automate customer communication.
- **Deliverables:**
  1. BullMQ worker process handling asynchronous jobs for email sending and webhook processing.
  2. Automated transactional emails via Resend (Order Confirmation, Shipping Dispatch, Refund).
  3. Scheduled cron job to clean up expired inventory reservations every 5 minutes.
  4. Daily Razorpay payment reconciliation job to flag any discrepancies.
- **Dependencies:** Upstash Redis TCP connection and Resend API key.
- **Verification Criteria:** Placing an order triggers a test email from Resend within 5 seconds.

---

### Phase 10: Performance Optimization, Security Audit & Production Launch
- **Goal:** Final hardening, speed optimization, and production deployment.
- **Deliverables:**
  1. Image optimization and caching audits (achieving Lighthouse performance score $> 90$).
  2. End-to-end automated testing with Playwright covering user registration, drop browsing, cart, and checkout.
  3. Production environment variable migration to Vercel production hosting.
  4. Domain cutover (`primhood.in`), SSL verification, and live Razorpay webhook registration.
- **Dependencies:** All previous phases.
- **Verification Criteria:** Clean test run of full automated E2E test suite against production environment.

---

# PART 8 — PRIORITY & RECOMMENDATIONS

### 8.1 The Top 5 Immediate Next Steps
1. **Fix Guest Cart Session Continuity (Phase 4):** Implement the middleware cookie injector so guest shoppers on the website receive a `ph_session` cookie and can add garments to bag without encountering an authorization error.
2. **Build the Global Storefront Shell (Phase 1):** Deploy the sticky header, navigation drawer, announcement bar, and luxury footer so the website feels like an authentic online store on desktop and mobile.
3. **Build the Customer Shopping Bag Drawer & Page (Phase 4):** Create the slide-over cart drawer and full cart page so customers can review items, adjust sizes, and apply coupon codes.
4. **Implement the Multi-Step Checkout Screen (Phase 5):** Build the frontend checkout flow that connects the existing `/api/checkout/begin` endpoint to the Razorpay Standard Checkout SDK.
5. **Build the Admin Products & Inventory Manager (Phase 8):** Replace the placeholder stubs in `/admin/products` and `/admin/inventory` so the brand owner can upload garments, set prices, and stock inventory directly from the browser.

---

### 8.2 What to Reuse vs What to Redesign

```
+----------------------------------------------------------------------------------------------------+
|                                    REUSE VS REDESIGN MATRIX                                        |
+------------------------------------------+-----------------------+---------------------------------+
| Component / Layer                        | Recommendation        | Reason                          |
+------------------------------------------+-----------------------+---------------------------------+
| Database Schema (001–010 Migrations)     | REUSE 100% AS-IS      | Flawless, tested, bank-grade    |
| Storage RLS Policies (010)               | REUSE 100% AS-IS      | Thoroughly verified, secure     |
| Inventory Reservation RPCs (008, 009)    | REUSE 100% AS-IS      | Atomic, race-condition proof   |
| Checkout Begin & Verify APIs             | REUSE 100% AS-IS      | Server-authoritative, hardened  |
| Razorpay & Shiprocket Webhook Handlers   | REUSE 100% AS-IS      | Idempotent outbox architecture  |
| RBAC Gate & TOTP MFA System              | REUSE 100% AS-IS      | Enterprise AAL2 enforcement     |
| Customer Auth Pages (Login/Register)     | REUSE & ENHANCE       | Fully functional; add Google/OTP|
| Storefront Layout (Header / Footer / Home| COMPLETE REDESIGN     | Currently minimal wireframe     |
| PDP Layout & Add-to-Cart Flow            | REDESIGN & ENHANCE    | Needs luxury aesthetics & drawer|
| Admin Panel Sections (8 Stubs)           | BUILD COMPLETE UI     | Database ready; needs visual UI |
| SCAN YOUR STORY Frontend Scanner         | BUILD FROM SCRATCH    | Schema ready; needs WebRTC tool |
+------------------------------------------+-----------------------+---------------------------------+
```

---

### 8.3 Risk Management & Launch Safeguards
1. **Never Bypass Server Price Calculation:** Continue strictly enforcing that the browser cart sends only `variantId` and `quantity`. Prices, discounts, and GST must always be computed on the server from the database.
2. **Always Keep Inventory Authority in PostgreSQL:** Upstash Redis is excellent for rate limiting and token caching, but PostgreSQL row-level locks (`SELECT FOR UPDATE`) must remain the sole authority for physical garment inventory.
3. **Enforce Two-Factor Authentication for All Administrative Staff:** Never lower the `aal2` TOTP gate on `/admin/*`. In the luxury apparel drop business, administrative account compromise leads to immediate inventory manipulation and financial leakage.

---
*Report compiled and verified from direct codebase analysis of PRIME.HOOD (`main`).*
