# WonderTales v3 — Multi-User Digital Publishing Company

Layered on top of the v2 production app. This turns WonderTales from a single-owner store into a publishing company where each sibling logs into a role-scoped dashboard, uploads their product type, and moves work through a real editorial workflow. **Apply `supabase/schema-v3.sql` after `supabase/schema.sql`.**

## The role model (enforced by RLS, not the UI)

| Role | Can do | Cannot do |
|------|--------|-----------|
| **Super Admin** | Everything: team, products, pricing, subscriptions, payments, analytics, marketing | — |
| **Content Manager** | Approve / publish / edit ALL content, manage categories, characters, series | See revenue, orders, subscriptions |
| **Book Creator** | Create/edit own **Story Books**, upload files, move them to *Pending Approval* | Touch other types, publish, see financials |
| **Audiobook Creator** | Same, for **Audiobooks** | ″ |
| **Puzzle Creator** | Same, for **Puzzle Books** | ″ |
| **Sticker Creator** | Same, for **Sticker Packs** | ″ |
| (customer) | Storefront, library, own account | Any staff area |

The boundaries are real: a Book Creator querying `orders` gets zero rows (RLS policy `super admin reads orders`), and querying another creator's draft gets zero rows (`products read` only returns `created_by = auth.uid()` for non-managers). The role→type lock is enforced in both the insert policy (`creator insert own`) and the upload API.

## Publishing workflow

`idea → writing → illustration → audio_production → review → ready_for_upload → pending_approval → published`

Creators move their own products up to **pending_approval**. Only a Content Manager / Super Admin can flip to **published** — enforced inside the `advance_workflow()` security-definer function and mirrored in `WorkflowBar`. Every transition is written to `workflow_history` (who, when, from→to, note).

## Where each sibling lands
Login routes by role (`homeForRole`): creators → `/studio`, content manager → `/admin/approvals`, super admin → `/admin`. The Super Admin assigns roles at `/admin/team` (or by setting `profiles.staff_role` directly).

```sql
-- make yourself the owner once:
update public.profiles set staff_role = 'super_admin', is_admin = true where email = 'you@example.com';
```

## Requirement → file map (v3 additions)

| Area | Where |
|------|-------|
| Roles + RBAC | `supabase/schema-v3.sql` (staff_role, helper fns, RLS), `src/lib/rbac.ts`, `src/lib/role.ts`, `middleware.ts` |
| Creator Studio (My Products, Drafts, Pending, Published, Sales count, Upload, Profile) | `src/app/studio/**` |
| Sales counts only (no revenue) for creators | `creator_sales_counts()` RPC + `studio/page.tsx` |
| Publishing workflow + tracking | `workflow_stage`, `workflow_history`, `advance_workflow()`, `components/WorkflowBar.tsx`, `api/workflow` |
| Role→type upload | `api/studio/products`, `api/studio/upload-url` (signed direct-to-storage), `components/UploadForm.tsx` |
| Content Manager approval queue | `src/app/admin/approvals/page.tsx` |
| Super Admin team management | `src/app/admin/team/page.tsx`, `api/admin/team` |
| Character universe (Pip/Luna/Benny/Daisy) | `characters` table (seeded), `characters/[slug]` SEO page, `product_characters` link |
| Series | `series` table, `series/[slug]` SEO page, `products.series_id` |
| New product taxonomy | `product_type` += story_book, puzzle_book, sticker_pack (audiobook kept) |
| Multi-format files (EPUB/PDF/MP3/ZIP/PNG/preview/cover) | `product_files` + `file_kind` enum |
| Marketing (referral, affiliate, campaigns) | `referrals`, `affiliates`, `email_campaigns` tables |
| Support tickets | `support_tickets` table |
| SEO: product/series/character/category URLs + sitemap | `shop/[slug]`, `series/[slug]`, `characters/[slug]`, `sitemap.ts` |
| Financial isolation | RLS: `super admin reads orders/subs`; dashboards gate on `canSeeFinancials` |

## Honest status
- **Production-grade:** the role model, RLS matrix, workflow gate, role→type enforcement, signed upload URLs, financial isolation, and login routing. These are the security-critical pieces and they're real — a creator cannot read revenue or another creator's work even by hitting the API directly.
- **Lean (real but thin UI):** the Studio tables, approval queue, and team page query live data and the contracts are correct, but the per-product file-management screen (where you attach uploaded EPUB/MP3 to a draft), the affiliate/referral dashboards, the campaign composer, and the support inbox are wired at the schema/API level and need their screens fleshed out.
- **Still needs you:** Storage buckets + real files; Stripe/PayPal/Resend keys (from v2); a cron to drain `email_jobs`; and a legal pass on the COPPA flow. The customer-facing store still uses the v2 shop; point its category filters at the new types (`story_book`, `puzzle_book`, `sticker_pack`, `audiobook`).
- **Not type-checked/built here:** transpiles clean across all 70 files; the first `npm run build` against real Supabase types will need a few `.select()` result casts adjusted.
