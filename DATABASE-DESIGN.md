# WonderTales Club — Database Design (v4: Creator Studio)

Per the brief: schema designed and explained **before** application code. Implemented in `supabase/schema-v4.sql`, applied after `schema-v2.sql` → `schema-v3.sql`. Unlike previous rounds, this chain was **actually deployed and runtime-tested** on a local PostgreSQL 16 with a stubbed Supabase `auth` schema — results at the bottom.

---

## 1. Entity map

```
auth.users ──1:1── profiles ──▶ roles ──▶ role_permissions ──▶ permissions (16)
                      │                 (defaults per role)
                      └──▶ user_permissions (per-user toggle overrides)

stories ──▶ story_categories          media_assets ──▶ media_folders
   │  ├──▶ cover/audio/video media_assets
   │  ├──▶ story_files (activity/coloring PDFs, many)
   │  └──▶ story_stage_history (append)        collections ──▶ collection_stories
cms_sections (draft jsonb / published jsonb) ──▶ cms_public view (site reads this)
ai_jobs ──▶ stories        notifications ──▶ profiles      activity_logs (append-only)
plans (little_dreamer / family_wonder / grand_adventure) ◀── subscriptions.plan_id
```

Everything from v2/v3 (parents, child profiles + COPPA consent, orders, entitlements, coupons, marketplace products) remains live underneath; v4 adds the Studio layer.

## 2. RBAC — configurable, exactly as the prototype

Three-layer resolution in `effective_perm(user, key)`:

1. **Suspended → false** for everything (matches the login screen blocking suspended accounts).
2. **Owner → true** for everything (Owner is unlimited and, per design, not editable/removable).
3. Otherwise: **per-user override** (`user_permissions`, the toggle switches) if present, else the **role default** (`role_permissions`).

Seeded roles and defaults are lifted verbatim from the prototype's `ROLE_PERMS`:

| Permission | Owner | Designer (Kami) | Content Admin (Ariba) | Content Mgr (Immo) | Media Designer (Laby) | Publ. Assistant (Sallu) |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| view_dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| upload_stories | ✓ | – | ✓ | – | – | ✓ |
| edit_stories | ✓ | – | ✓ | ✓ | – | ✓ |
| publish_stories | ✓ | – | ✓ | ✓ | – | – |
| delete_stories | ✓ | – | – | – | – | – |
| upload_images | ✓ | ✓ | – | – | ✓ | – |
| upload_videos | ✓ | – | – | – | ✓ | – |
| manage_media | ✓ | ✓ | – | – | ✓ | – |
| edit_homepage | ✓ | – | – | – | – | – |
| manage_theme | ✓ | ✓ | – | – | – | – |
| manage_categories | ✓ | – | ✓ | – | – | – |
| manage_collections | ✓ | – | ✓ | – | – | – |
| manage_users | ✓ | – | – | – | – | – |
| view_analytics | ✓ | – | – | ✓ | – | – |
| manage_billing | ✓ | – | – | – | – | – |
| owner_only | ✓ | – | – | – | – | – |

Only the Owner writes to `roles`, `role_permissions`, and `user_permissions` (RLS), matching "Only Owner can change permissions." `assign_role_by_email()` (owner-only, security definer) attaches a role once a teammate signs up.

**Note on names:** the brief said "Media Manager / Assistant"; the approved design says "Media Designer / Publishing Assistant." The design handoff is the source of truth, so the design's names are seeded. The brief's five team members (Kami, Ariba, Immo, Laby, Sallu) map 1:1.

## 3. Stories & pipeline

`stories` is deliberately **separate from the v2 `products` marketplace table**: the Studio pipeline is editorial (text, audio, review states); commerce (pricing enums, entitlements) stays on products, and a published story can be linked to a sellable product later without either table carrying the other's baggage.

Stages: `draft → submitted → needs_review → approved → scheduled → published` (+ `archived`), matching the Kanban. Transitions go through `advance_story()` (security definer), which enforces the design's gates — authors submit their own; `edit_stories` runs review; **only `publish_stories` may approve/schedule/publish** — and writes both `story_stage_history` and the activity log with the design's status-chip words (Live/Approved/Updated). Deleting requires `delete_stories` (RLS delete policy), which by default only the Owner holds.

## 4. Media library

`media_assets` (typed image/video/audio/pdf, folder, tags[], bytes) + seeded folders (Covers, Illustrations, Audio, Video, Coloring, Marketing). **Replace-in-place**: an asset's `id` and `storage_path` are stable; re-uploading updates the same row (`replaced_at`), so stories and CMS sections referencing it never break — exactly the handoff's requirement. `storage_usage` view feeds the sidebar meter. Upload RLS is per-type: images need `upload_images`, videos `upload_videos`, audio/PDF fall under `manage_media` or `upload_stories`; deletion always needs `manage_media`.

## 5. Website CMS

`cms_sections`: one row per section (13 seeded keys from the editor's section list), with **`draft` jsonb and `published` jsonb side by side**. The editor writes `draft` on every keystroke; "🚀 Publish changes" copies draft→published and stamps `published_at`. The public site reads only the `cms_public` view (published content), so unfinished edits can never leak. Writes require `edit_homepage`.

## 6. AI Studio, notifications, activity log

- `ai_jobs`: one row per generation — 12-tool enum matching the card grid, input/output, `provider` left null until the Anthropic integration is connected. "Save to story notes" appends to `stories.notes`.
- `notifications`: per-user rows with `read_at`; the bell badge is `count(read_at is null)`; the drawer's "mark all read" is one update. Types cover the handoff's six events.
- `activity_logs`: **append-only by construction** — UPDATE/DELETE are revoked from the API roles and no update/delete policies exist, so even the Owner's JWT cannot alter history (proven in testing below). Reading requires `manage_users`; every pipeline move, CMS publish, and team change writes here via `log_activity()`.

## 7. Pricing

New `plans` table seeded with the design's public pricing — Little Dreamer $4.99, **Family Wonder $8.99 (featured, "Most Loved by Families")**, Grand Adventure $19.99 — rather than growing the v2 enum (enum `ADD VALUE` + same-transaction seeding is a real deploy hazard). `subscriptions.plan_id` references it; old enum rows keep working. ⚠️ **Assumption to confirm:** included child profiles per plan (set 1 / 3 / 6) — the design shows prices but not profile counts.

## 8. What SQL cannot do (and where it's handled instead)

- **Creating the five team accounts:** Supabase auth users can't be safely created from SQL — each sibling signs up once, then the Owner runs `assign_role_by_email('kami@…','designer')` etc. (or uses the Team page once built).
- **30-minute sessions, rate limiting, bcrypt:** Supabase Auth config (JWT expiry) and its built-in password hashing — dashboard settings, not schema.
- **Storage buckets** (`media`, plus v2's `public`/`protected`) are created in the Supabase dashboard; the schema stores paths.
- **Analytics numbers** in the design (revenue, subscribers, completion) will come from `analytics_events` + Stripe — the tables exist; the aggregation queries belong to Phase 7.

## 9. Validation evidence (PostgreSQL 16, stubbed `auth` schema)

- **Full chain `v2 → v3 → v4` deploys clean** on an empty database: 49 tables, **71 RLS policies**, 99 functions.
- **Caught & fixed during testing:** v4's `updated_at` trigger referenced `touch_updated_at()`, which existed only in the retired v1 schema — the function is now defined in v4 itself. (This is exactly the class of bug that shipped in v1's coupon FK; deploy-testing catches what eyeballing doesn't.)
- **Permission matrix executed:** all 7 role-default checks match `ROLE_PERMS`; per-user override flips Immo's `upload_stories` to true; suspension zeroes every permission.
- **Pipeline gates executed:** Sallu (Publishing Assistant) creates + submits a story but is **blocked from publishing** ("requires Publish Stories"); Ariba (Content Admin) publishes it; `story_stage_history` and `activity_logs` both record the moves with correct status text.
- **Append-only audit proven:** with full table grants and a working `auth.uid()`, UPDATE and DELETE on `activity_logs` both fail with `permission denied` — even for the Owner's JWT.
- v3's `public.current_role()` also verified at runtime (returns the staff role correctly under a JWT).

## 10. Next: Phase 1 build

With the schema proven, Phase 1 (per the brief's process) is: Next.js project setup → Supabase Auth wiring → this schema applied → role-aware login/session (30-min expiry, suspended-account block) → the app shell with permission-filtered nav. The v2 codebase already provides auth actions, middleware, and clients to extend rather than rewrite.
