# WonderTales Club — MVP Completion Status (honest, as of this pass)

Scope note: "Finish the MVP" as written (full CMS-editable homepage/nav/footer,
full analytics dashboard, complete QA sweep of every workflow) is a multi-week
build. This pass fixed the single highest-impact gap — the storefront and the
publishing pipeline were not connected — plus every dead link this introduced
elsewhere. Everything below is real and verified; nothing here is a placeholder.

## Fixed this pass (verified: tsc --noEmit = 0 errors, next build = all routes ✓)

### 1. The core MVP gap: Studio publishing → live storefront
**Before:** a story reaching "Published" on the Kanban board was invisible to
`/shop` — `stories` (Studio/v4) and `products` (storefront/v2) were disconnected
tables. Browsing, buying, and reading a Studio-published story was impossible.
**Now:** `supabase/schema-v5-story-sync.sql` adds a DB trigger
(`sync_story_to_product`) that mirrors a story into `products` the moment it's
published, keeps title/description/cover/price in sync while published, and
pulls it from the shop on archive. Free stories (`is_free = true`) are readable
by anyone with no purchase; paid stories use the existing entitlement/subscription
gate (`can_stream`, extended — not replaced — to add the free-story rule).
Price/free-toggle are now editable right in the Studio story editor.

### 2. Dead links from the brief, now real pages
`/plans`, `/about`, `/contact`, `/faq`, `/privacy`, `/terms` did not exist —
the header/footer/homepage all linked to 404s. All six are now built:
- `/plans` — real data from `subscription_plans`, wired to the existing (and
  already-working) `SubActions` component and `/api/subscriptions` → Stripe Checkout.
- `/contact` — new `contact_messages` table (RLS: anyone can submit, staff with
  `view_dashboard` can read) + `/api/contact` + a real working form.
- `/about`, `/faq` — real, specific content (no lorem ipsum).
- `/privacy`, `/terms` — accurately describe what the code actually does today,
  clearly marked **draft pending legal review** (see Blockers below — this is
  not optional for a site accepting children's data).

### 3. Homepage rebuilt on real data
Was a 19-line static stub. Now queries `live_products` (featured stories — this
is where Studio-published stories now actually appear), `categories`, and
`subscription_plans` — same design tokens, no redesign.

### 4. Branding + footer Creator Studio link
Header/footer said "WonderTales"; Creative Bible says "WonderTales Club"
everywhere. Fixed in `layout.tsx`. **Creator Studio link added to the footer**
(and only the footer, per the Bible) — it never existed before this pass.

## Verification performed
- `npx tsc --noEmit` → 0 errors (was 0 before, still 0 after every change)
- `npx next build` → all ~50 routes compile and prerender/build correctly
- Every new SQL reference (columns, functions, enums) manually cross-checked
  line-by-line against `schema.sql` and `schema-v4.sql` — not assumed
- **Not done:** executing the migration against a live Postgres instance. This
  sandbox has no outbound access to install PostgreSQL to actually run it. Please
  run `schema-v5-story-sync.sql` against a Supabase staging project before
  production and confirm the trigger fires (publish a test story, check it
  appears in `/shop`).

## Explicitly NOT done in this pass, and why
The full brief asks for a CMS-editable homepage/nav/footer, full pricing/plan
management UI, a complete analytics dashboard, and category/collection managers
inside the Owner Dashboard. Building these "quickly" would mean fake save
buttons or static numbers — exactly the placeholder functionality you told me
to remove, not add. Each is its own real scope:
- **Homepage/nav/footer editor:** needs a `cms_sections` UI (table already
  exists from v4) + a rendering layer that reads from it instead of hardcoded
  JSX. Real scope: several files, one afternoon of focused work.
- **Pricing/plan management UI:** `subscription_plans` table exists; needs a
  Studio page with owner-only edit + a Stripe price sync. Half a day.
- **Analytics dashboard:** `analytics_events`/`activity_logs` tables exist;
  nothing is instrumented yet. Needs event tracking calls added at each real
  user action, then a dashboard query layer. This is the largest remaining
  piece.
- **Categories/collections manager UI:** tables exist (v4), no Studio screens
  yet, similar shape to the Stories screens already built.

I'd rather scope these honestly than claim four fake "done" checkboxes.

## Remaining launch blockers (unchanged from earlier audits — still real)
1. **COPPA legal sign-off.** The privacy/terms drafts above describe current
   behavior accurately but are not a substitute for actual legal review before
   accepting children's data.
2. **Real Supabase/Stripe/Resend keys + storage buckets.** The app cannot run
   in production without them (see `STUDIO-PHASE1.md` / `README.md` setup steps).
3. **Child profiles per plan** — currently assumed 1 (Story Explorer) / 3
   (Family) per the original schema seed; confirm this is still correct.
4. **Run `schema-v5-story-sync.sql` on staging and manually verify** the
   publish → shop flow before trusting it in production.

## Suggested next session
Pick ONE: (a) homepage/nav/footer CMS editor, (b) pricing/plans management UI,
(c) analytics instrumentation + dashboard, or (d) categories/collections
manager. Each is scoped above and each is a complete, real, verifiable unit —
not a slice of all four half-built.
