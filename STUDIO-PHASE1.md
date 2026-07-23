# WonderTales Club — Studio Phase 1 (Build Notes & Setup)

Per Creative Bible v1.0 Development Priority. Design system untouched — everything
reuses the existing globals.css tokens (Baloo 2 / Nunito, lilac/coral/ink).

## What's new in this drop

| Area | Files |
|---|---|
| v4 permission library | `src/lib/permissions.ts` — roles + role_permissions + user_permissions, stage map, transition rules |
| Account-picker login | `src/app/studio-login/page.tsx` + `src/app/api/studio/team/route.ts` |
| Studio shell | `src/app/studio/layout.tsx` + `studio.css` (sidebar, role chip, access gate) |
| Dashboard | `src/app/studio/page.tsx` — pipeline stats + recent workflow activity |
| Story management | `src/app/studio/stories/` — list w/ stage filters, create, full editor, delete |
| Publishing board | `src/app/studio/board/` — 7-column Kanban (Draft→…→Archived), one-tap stage moves via `advance_story()` (DB enforces gates + records history) |
| Media library | `src/app/studio/media/` + `src/app/api/studio/media/*` — folders, uploads via signed URLs into the `media` bucket, Creative Bible asset standards shown at upload |
| Team seed | `supabase/seed-team-v1.sql` — Creative Bible role titles + per-sibling permissions + starter folders |
| Bibles archived | `docs/CREATIVE-BIBLE-v1.md`, `docs/CCD-OPERATING-SYSTEM.md` |

Role mapping (role keys unchanged, display names now match the Bible):
Owner=Rayhan · content_admin=Kami (Chief Creative Director) · content_manager=Ariba
(Educational Story Director) · media_designer=Laby (Art Director) · designer=Immo
(Publishing Operations) · publishing_assistant=Sallu (Publishing Assistant).

## Errors found & fixed during "no errors" verification
1. `package.json` pinned `react: 19.0.0-rc` — not an installable version; app could
   never `npm install`. → Now `next ^15.1.6` + `react 19` stable (supported pairing).
2. `/login` used `useSearchParams()` without a Suspense boundary — hard build failure
   on Vercel. → Wrapped in `<Suspense>`.
3. Implicit-any params in `middleware.ts` / `src/lib/supabase/server.ts`. → Typed.
Verification: `tsc --noEmit` = 0 errors · `next build` = ✓ all 50 routes.

## Setup (one-time)
1. Supabase SQL editor: run `supabase/schema.sql` → `schema-v3.sql` → `schema-v4.sql`
   (skip any already applied), then `supabase/seed-team-v1.sql`.
2. Storage: create bucket **`media`** (private).
3. Each sibling signs up once at `/signup`, then in SQL uncomment + run the
   `assign_role(...)` lines in seed-team-v1.sql with their real emails (avatars too).
4. `.env.local`: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
   SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_SITE_URL (+ Stripe keys when ready).
5. `npm install && npm run dev` → open **/studio-login**.

## Notes
- Legacy v3 pages (`/studio/upload`, `/admin/*`) still compile and remain reachable
  for back-compat; the new shell doesn't link them. We can retire them in Phase 2.
- Public site footer should link "Creator Studio" → `/studio-login` (footer only,
  per the Bible). 
- Parked decisions still open: child profiles per plan (assumed 1/3/6) and COPPA
  consent legal sign-off — both remain launch blockers for the public site.
- CCD first task (Gold/Silver/Bronze audit of the 200-story library) starts as soon
  as the story files are uploaded.
