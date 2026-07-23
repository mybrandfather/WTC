# WonderTales — Production Application

Next.js 15 (App Router) + Supabase + Stripe + PayPal. This is the production codebase that replaces the prototype: real auth, RBAC, RLS, payments, entitlements, content delivery, COPPA consent, SEO, and analytics. The visual language (design tokens, colours, fonts) is preserved in `src/app/globals.css`.

## Quick start

```bash
npm install
cp .env.example .env.local        # fill in real keys
# 1) Supabase: run supabase/schema.sql in the SQL editor (or `supabase db push`)
# 2) Create two Storage buckets:  public  (covers/previews)  and  protected  (master + stream files)
# 3) In Stripe: create 3 recurring prices ($9.99, $17.99, $3.99) + a webhook to /api/webhooks/stripe
npm run dev
```

Make yourself an admin after signing up once:
```sql
update public.profiles set is_admin = true where email = 'you@example.com';
```

## Security model (what the prototype got wrong, fixed here)
- **No client-trusted access.** Every gate is server-side: middleware + RLS + DB functions (`can_download`, `can_stream`).
- **Admin is real.** `middleware.ts` blocks `/admin` unless `profiles.is_admin`; RLS independently blocks admin writes. A leaked URL is harmless.
- **Prices are recomputed server-side** in `/api/checkout` — client amounts are never trusted.
- **Entitlements are created only by verified webhooks** (`src/lib/fulfillment.ts`), idempotent via a unique `orders.provider_ref` and an upsert on entitlements.
- **Downloads** are 60-second signed URLs minted only after `can_download` passes; the `protected` bucket is never public.
- **No XSS sinks.** All rendering is JSX-escaped; the prototype's `innerHTML` pattern is gone.
- Security headers set in `next.config.mjs`.

## Requirement → implementation map

| # | Requirement | Where |
|---|-------------|-------|
| 1 | Real Supabase Auth | `src/lib/supabase/*`, `src/app/auth/actions.ts` |
| 2 | Email verification | `auth/actions.ts` (signUp `emailRedirectTo`) + `auth/callback/route.ts` |
| 3 | Password reset | `auth/actions.ts` (`requestReset`/`updatePassword`), `reset-password/`, `update-password/` |
| 4 | Role-based access control | `middleware.ts`, `is_admin()` SQL + RLS |
| 5 | Admin-only dashboard | `middleware.ts` guard + `src/app/admin/page.tsx` |
| 6 | Row-level security | `supabase/schema.sql` (RLS on every user table) |
| 7 | Stripe subscription billing | `api/subscriptions/route.ts`, `src/lib/stripe.ts` (base + extra-child line item) |
| 8 | Stripe webhooks | `api/webhooks/stripe/route.ts` (signature-verified, idempotent) |
| 9 | PayPal integration | `src/lib/paypal.ts`, `api/paypal/create-order`, `api/paypal/capture`, `api/webhooks/paypal` |
| 10 | Product purchases | `api/checkout/route.ts` → `src/lib/fulfillment.ts` |
| 11 | Entitlement system | `entitlements` table, `can_download`/`can_stream`, `fulfillment.ts` |
| 12 | Ebook reader | `components/EbookReader.tsx`, `read/[productId]/page.tsx` |
| 13 | Audio player | `components/MediaPlayer.tsx` (kind=audio) |
| 14 | Video player | `components/MediaPlayer.tsx` (kind=video) |
| 15 | Secure digital downloads | `api/download/[productId]/route.ts` (signed URL + log) |
| 16 | Cart persistence | `carts`/`cart_items` tables, `api/cart/route.ts` |
| 17 | User library | `account/library/page.tsx` |
| 18 | Child profiles | `child_profiles` table, `api/children/route.ts`, `account/children` |
| 19 | Parent dashboard | `account/*` |
| 20 | COPPA-compliant signup | required consent checkbox + `consent_records` insert in `auth/actions.ts` |
| 21 | Consent records | `consent_records` table (immutable log; child creation requires one) |
| 22 | Product reviews | `reviews` table, `api/reviews/route.ts` (customers only) |
| 23 | Wishlist persistence | `wishlist` table, `api/wishlist/route.ts`, `account/wishlist` |
| 24 | Search | `search_products` RPC (tsvector + trigram), `api/search`, `shop` |
| 25 | Analytics tracking | `analytics_events`, `src/lib/analytics.ts`, `api/analytics` |
| 26 | Email marketing | `src/lib/email.ts` (Resend + `email_jobs` welcome queue), `api/newsletter` |
| 27 | Sitemap generation | `src/app/sitemap.ts` (dynamic from live products) |
| 28 | Product SEO pages | `shop/[slug]/page.tsx` (SSR + Product/Offer/AggregateRating JSON-LD) |
| 29 | Error logging | `src/lib/logger.ts` (Sentry + `error_logs` fallback) |
| 30 | Production deployment | this README, `.env.example`, `next.config.mjs`, security headers |

## What still needs YOU (cannot be done from code alone)
1. **Real credentials** — Stripe keys + 3 price IDs, PayPal app, Resend key, Supabase project. Put them in `.env.local` / Vercel env.
2. **Storage buckets** — create `public` and `protected`; upload cover/preview/master/stream files; set `products.file_url` / `stream_url` to the object paths.
3. **Email templates** — the welcome queue enqueues `welcome_1/2`, `coupon_10`; supply the HTML and a cron (Supabase scheduled function or Vercel cron) to drain `email_jobs`.
4. **A scheduled job** to flip `scheduled` products live at `publish_at` (or rely on the `live_products` view, already time-aware).
5. **Legal review** — the COPPA flow records consent and gates child PII, but verifiable-consent strength (credit-card/ID vs email) and your privacy policy must be signed off by counsel before launch.
6. **Cookie-consent banner** for EU/UK and a tax solution (Stripe Tax) — scaffolded conceptually, not bundled.

## Honest status
The security- and money-critical paths (auth, RBAC, RLS, Stripe/PayPal → idempotent fulfillment, signed-URL downloads, consent) are written to production grade. The dashboards (account, admin) are real and query live data but are intentionally lean — admin product CRUD sub-routes, full coupon/email UIs, and the cart/checkout *page* are wired at the API level and need their screens fleshed out. Treat this as a deployable spine, not a finished consumer app: it compiles, the contracts are correct, and nothing is faked — but it expects your keys, content, and a final legal pass before real customers.
