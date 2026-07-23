-- ============================================================================
--  WonderTales Club — Schema v4: Creator Studio (per approved design handoff)
--  Apply AFTER schema.sql (v2) and schema-v3.sql. Additive migration.
--
--  Implements the handoff's data model exactly:
--   • Configurable RBAC: roles, permissions (16 keys), role_permissions
--     (defaults from the prototype's ROLE_PERMS), user_permissions (per-user
--     toggle overrides). Owner has everything; suspended users have nothing.
--   • Stories + publishing pipeline: draft → submitted → needs_review →
--     approved → scheduled → published (+ archived), with stage history.
--   • Media library: typed assets, folders (Covers/Illustrations/Audio/Video/
--     Coloring/Marketing), tags, replace-in-place by stable id.
--   • Website CMS: per-section draft vs published JSON; public reads published.
--   • AI Studio job log (12 tools), Notifications, append-only Activity Log.
--   • New public pricing: Little Dreamer $4.99 / Family Wonder $8.99 /
--     Grand Adventure $19.99 (plans table; v2 enum kept for back-compat).
-- ============================================================================
set check_function_bodies = off;

-- ---------------------------------------------------------------------------
-- 1. ROLES & PERMISSIONS (configurable — the enum roles of v3 stay for
--    back-compat, but v4's role_id + permission tables are now authoritative)
-- ---------------------------------------------------------------------------
create table if not exists public.roles (
  id         uuid primary key default uuid_generate_v4(),
  key        text unique not null,
  name       text not null,
  color      text,
  is_system  boolean not null default false,   -- owner row: not deletable/editable
  sort_order int not null default 0
);

create table if not exists public.permissions (
  key   text primary key,
  label text not null,
  grp   text not null                           -- GENERAL / STORIES / MEDIA / WEBSITE / ADMIN
);

create table if not exists public.role_permissions (
  role_id        uuid not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role_id, permission_key)
);

-- per-user overrides: the toggle switches in Team & Permissions
create table if not exists public.user_permissions (
  user_id        uuid not null references public.profiles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  enabled        boolean not null,
  primary key (user_id, permission_key)
);

alter table public.profiles add column if not exists role_id uuid references public.roles(id);
alter table public.profiles add column if not exists suspended boolean not null default false;
alter table public.profiles add column if not exists last_login_at timestamptz;
alter table public.profiles add column if not exists avatar text;

-- seed the 16 permissions (keys snake_cased from the prototype's PERMS list)
insert into public.permissions(key,label,grp) values
  ('view_dashboard','View Dashboard','GENERAL'),
  ('upload_stories','Upload Stories','STORIES'),
  ('edit_stories','Edit Stories','STORIES'),
  ('publish_stories','Publish Stories','STORIES'),
  ('delete_stories','Delete Stories','STORIES'),
  ('upload_images','Upload Images','MEDIA'),
  ('upload_videos','Upload Videos','MEDIA'),
  ('manage_media','Manage Media Library','MEDIA'),
  ('edit_homepage','Edit Homepage','WEBSITE'),
  ('manage_theme','Manage Theme','WEBSITE'),
  ('manage_categories','Manage Categories','WEBSITE'),
  ('manage_collections','Manage Collections','WEBSITE'),
  ('manage_users','Manage Users','ADMIN'),
  ('view_analytics','View Analytics','ADMIN'),
  ('manage_billing','Manage Billing & Pricing','ADMIN'),
  ('owner_only','Owner-Only (AI settings, branding, storage)','ADMIN')
on conflict (key) do update set label = excluded.label, grp = excluded.grp;

-- seed the 6 roles
insert into public.roles(key,name,color,is_system,sort_order) values
  ('owner','Owner','#F0C674',true,0),
  ('designer','Designer','#9B72CF',false,1),
  ('content_admin','Content Admin','#7C4DFF',false,2),
  ('content_manager','Content Manager','#2E7CE9',false,3),
  ('media_designer','Media Designer','#1E8C7F',false,4),
  ('publishing_assistant','Publishing Assistant','#E9932E',false,5)
on conflict (key) do nothing;

-- seed role defaults EXACTLY as the prototype's ROLE_PERMS
-- (Owner gets every permission; others per design.)
insert into public.role_permissions(role_id, permission_key)
select r.id, p.key from public.roles r cross join public.permissions p where r.key='owner'
on conflict do nothing;
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_images'),('manage_media'),('manage_theme')) as x(k) on true
where r.key='designer' on conflict do nothing;
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_stories'),('edit_stories'),('publish_stories'),('manage_categories'),('manage_collections')) as x(k) on true
where r.key='content_admin' on conflict do nothing;
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('edit_stories'),('publish_stories'),('view_analytics')) as x(k) on true
where r.key='content_manager' on conflict do nothing;
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_images'),('upload_videos'),('manage_media')) as x(k) on true
where r.key='media_designer' on conflict do nothing;
insert into public.role_permissions(role_id, permission_key)
select r.id, x.k from public.roles r
join (values ('view_dashboard'),('upload_stories'),('edit_stories')) as x(k) on true
where r.key='publishing_assistant' on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. PERMISSION RESOLUTION
--    effective = suspended ? false
--              : owner ? true
--              : user override if present, else role default
-- ---------------------------------------------------------------------------
create or replace function public.effective_perm(p_user uuid, p_key text)
returns boolean language sql stable security definer set search_path=public as $$
  select case
    when p_user is null then false
    when exists(select 1 from profiles pr where pr.id=p_user and pr.suspended) then false
    when exists(select 1 from profiles pr join roles r on r.id=pr.role_id
                where pr.id=p_user and r.key='owner') then true
    else coalesce(
      (select up.enabled from user_permissions up
        where up.user_id=p_user and up.permission_key=p_key),
      exists(select 1 from profiles pr
             join role_permissions rp on rp.role_id=pr.role_id
             where pr.id=p_user and rp.permission_key=p_key))
  end;
$$;

create or replace function public.has_perm(p_key text)
returns boolean language sql stable as $$ select public.effective_perm(auth.uid(), p_key) $$;

create or replace function public.is_owner_v4()
returns boolean language sql stable as $$
  select exists(select 1 from public.profiles pr join public.roles r on r.id=pr.role_id
                where pr.id=auth.uid() and r.key='owner' and not pr.suspended);
$$;

-- Owner assigns roles by email once a member signs up (auth users can't be
-- created from SQL — see design doc). Owner-only, security definer.
create or replace function public.assign_role_by_email(p_email text, p_role_key text)
returns void language plpgsql security definer set search_path=public as $$
declare v_role uuid;
begin
  if not public.is_owner_v4() then raise exception 'owner only'; end if;
  select id into v_role from roles where key=p_role_key;
  if v_role is null then raise exception 'unknown role %', p_role_key; end if;
  update profiles set role_id=v_role, is_admin=(p_role_key='owner') where email=p_email;
end $$;

-- ---------------------------------------------------------------------------
-- 3. STORIES & PUBLISHING PIPELINE
--    A dedicated stories table (distinct from marketplace `products`): the
--    Studio pipeline manages editorial content; a story can later be linked to
--    a sellable product without entangling commerce columns in editorial flow.
-- ---------------------------------------------------------------------------
do $$ begin
  create type story_stage as enum
    ('draft','submitted','needs_review','approved','scheduled','published','archived');
  create type media_kind as enum ('image','video','audio','pdf');
  create type ai_tool as enum
    ('improve_story','rewrite_story','grammar_check','story_summary','reading_questions',
     'generate_quiz','coloring_ideas','audio_script','social_posts','seo_metadata',
     'generate_keywords','product_description');
exception when duplicate_object then null; end $$;

create table if not exists public.story_categories (
  id uuid primary key default uuid_generate_v4(),
  slug text unique not null,
  name text not null,
  sort_order int not null default 0
);
insert into public.story_categories(slug,name,sort_order) values
  ('bedtime','Bedtime',1),('adventure','Adventure',2),('fantasy','Fantasy',3),
  ('nature','Nature',4),('seasonal','Seasonal',5),('classic','Classic',6)
on conflict (slug) do nothing;

create table if not exists public.media_folders (
  id uuid primary key default uuid_generate_v4(),
  key text unique not null,
  name text not null,
  sort_order int not null default 0
);
insert into public.media_folders(key,name,sort_order) values
  ('covers','Covers',1),('illustrations','Illustrations',2),('audio','Audio',3),
  ('video','Video',4),('coloring','Coloring',5),('marketing','Marketing',6)
on conflict (key) do nothing;

create table if not exists public.media_assets (
  id           uuid primary key default uuid_generate_v4(),
  filename     text not null,
  type         media_kind not null,
  folder_id    uuid references public.media_folders(id) on delete set null,
  bucket       text not null default 'media',
  storage_path text not null,
  bytes        bigint not null default 0,
  tags         text[] not null default '{}',
  width        int, height int, duration_seconds int,
  uploaded_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  replaced_at  timestamptz                              -- replace-in-place keeps id + references stable
);
create index if not exists idx_media_type on public.media_assets(type);
create index if not exists idx_media_folder on public.media_assets(folder_id);
create index if not exists idx_media_tags on public.media_assets using gin(tags);

create table if not exists public.stories (
  id               uuid primary key default uuid_generate_v4(),
  title            text not null,
  slug             text unique not null,
  description      text,
  story_text       text,
  author_id        uuid references public.profiles(id) on delete set null,
  category_id      uuid references public.story_categories(id) on delete set null,
  age_group        text,
  reading_time_min int,
  stage            story_stage not null default 'draft',
  scheduled_at     timestamptz,
  published_at     timestamptz,
  cover_media_id   uuid references public.media_assets(id) on delete set null,
  audio_media_id   uuid references public.media_assets(id) on delete set null,
  video_media_id   uuid references public.media_assets(id) on delete set null,
  notes            text,                                 -- AI Studio "save to story notes"
  icon             text,                                 -- emoji cover placeholder from design
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists idx_stories_stage on public.stories(stage);
create index if not exists idx_stories_author on public.stories(author_id);

-- activity/coloring attachments (many per story)
create table if not exists public.story_files (
  story_id uuid not null references public.stories(id) on delete cascade,
  media_id uuid not null references public.media_assets(id) on delete cascade,
  purpose  text not null default 'activity',             -- activity | coloring | extra
  primary key (story_id, media_id)
);

create table if not exists public.story_stage_history (
  id bigint generated always as identity primary key,
  story_id  uuid not null references public.stories(id) on delete cascade,
  from_stage story_stage,
  to_stage   story_stage not null,
  actor_id   uuid references public.profiles(id),
  note       text,
  created_at timestamptz not null default now()
);

-- collections (curated groupings shown on the homepage)
create table if not exists public.collections (
  id uuid primary key default uuid_generate_v4(),
  slug text unique not null,
  title text not null,
  description text,
  sort_order int not null default 0
);
create table if not exists public.collection_stories (
  collection_id uuid not null references public.collections(id) on delete cascade,
  story_id      uuid not null references public.stories(id) on delete cascade,
  sort_order    int not null default 0,
  primary key (collection_id, story_id)
);

-- ---------------------------------------------------------------------------
-- 4. WEBSITE CMS — draft vs published JSON per section; public reads published
-- ---------------------------------------------------------------------------
create table if not exists public.cms_sections (
  key          text primary key,
  name         text not null,
  draft        jsonb not null default '{}',
  published    jsonb,
  updated_by   uuid references public.profiles(id),
  updated_at   timestamptz not null default now(),
  published_at timestamptz
);
insert into public.cms_sections(key,name) values
  ('announcement_bar','Announcement bar'),('hero','Homepage hero'),
  ('background_videos','Background videos'),('featured_stories','Featured stories'),
  ('collections','Collections'),('categories','Story categories'),
  ('navigation','Navigation'),('pricing','Pricing'),('faqs','FAQs'),
  ('testimonials','Testimonials'),('promo_banners','Promo banners'),
  ('footer','Footer'),('seo','SEO metadata')
on conflict (key) do nothing;

-- the public site reads ONLY published content through this view
create or replace view public.cms_public as
  select key, published as fields, published_at
  from public.cms_sections where published is not null;

-- ---------------------------------------------------------------------------
-- 5. AI STUDIO JOBS / NOTIFICATIONS / ACTIVITY LOG
-- ---------------------------------------------------------------------------
create table if not exists public.ai_jobs (
  id         uuid primary key default uuid_generate_v4(),
  tool       ai_tool not null,
  story_id   uuid references public.stories(id) on delete set null,
  input      text,
  output     text,
  status     text not null default 'completed',          -- queued | running | completed | failed
  provider   text,                                       -- 'anthropic' etc. — connected later
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null,                              -- approval_waiting | upload_done | upload_failed | missing_asset | new_subscriber | cancelled | review_done
  title      text not null,
  body       text,
  payload    jsonb not null default '{}',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_notif_user on public.notifications(user_id, read_at);

-- Append-only audit log. UPDATE/DELETE are revoked below; there are no
-- update/delete RLS policies, so rows can never be altered from the API.
create table if not exists public.activity_logs (
  id          bigint generated always as identity primary key,
  user_id     uuid references public.profiles(id) on delete set null,
  action      text not null,                             -- "uploaded a new illustration"
  entity_type text,                                      -- story | media | cms | team | auth | billing
  entity_id   text,
  status      text,                                      -- Live/Saved/Pending/Deleted... (chip color in UI)
  meta        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists idx_act_user on public.activity_logs(user_id);
create index if not exists idx_act_time on public.activity_logs(created_at desc);
revoke update, delete on public.activity_logs from authenticated, anon;

create or replace function public.log_activity(p_action text, p_entity_type text, p_entity_id text, p_status text, p_meta jsonb default '{}')
returns void language sql security definer set search_path=public as $$
  insert into activity_logs(user_id, action, entity_type, entity_id, status, meta)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_status, p_meta);
$$;

-- ---------------------------------------------------------------------------
-- 6. PIPELINE TRANSITIONS — permission-gated, history + activity logged
--    authors submit their own; edit_stories runs review; ONLY publish_stories
--    may approve/schedule/publish; archive needs publish_stories.
-- ---------------------------------------------------------------------------
create or replace function public.advance_story(p_story uuid, p_to story_stage, p_note text default null)
returns void language plpgsql security definer set search_path=public as $$
declare v_from story_stage; v_author uuid;
begin
  select stage, author_id into v_from, v_author from stories where id=p_story;
  if v_from is null then raise exception 'story not found'; end if;

  if p_to = 'submitted' then
    if not (v_author = auth.uid() or public.has_perm('edit_stories')) then
      raise exception 'only the author (or an editor) can submit'; end if;
  elsif p_to = 'needs_review' then
    if not public.has_perm('edit_stories') then raise exception 'requires Edit Stories'; end if;
  elsif p_to in ('approved','scheduled','published','archived') then
    if not public.has_perm('publish_stories') then raise exception 'requires Publish Stories'; end if;
  elsif p_to = 'draft' then
    if not (v_author = auth.uid() or public.has_perm('edit_stories')) then
      raise exception 'requires Edit Stories'; end if;
  end if;

  update stories set
    stage = p_to,
    published_at = case when p_to='published' then now() else published_at end,
    updated_at = now()
  where id = p_story;

  insert into story_stage_history(story_id, from_stage, to_stage, actor_id, note)
  values (p_story, v_from, p_to, auth.uid(), p_note);
  perform public.log_activity(
    format('moved story to %s', replace(p_to::text,'_',' ')), 'story', p_story::text,
    case p_to when 'published' then 'Live' when 'approved' then 'Approved' else 'Updated' end);
end $$;

-- ---------------------------------------------------------------------------
-- 7. NEW PUBLIC PRICING (design is source of truth). New `plans` table rather
--    than growing the v2 enum (enum ADD VALUE + same-transaction seeding is a
--    deploy hazard). Old subscription rows keep their enum; new signups use
--    plan_id. Included-children counts are assumptions to confirm (see doc).
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  code              text primary key,
  name              text not null,
  base_cents        int not null,
  included_children int not null default 1,
  featured          boolean not null default false,
  badge             text,
  stripe_price_id   text,
  sort_order        int not null default 0
);
insert into public.plans(code,name,base_cents,included_children,featured,badge,sort_order) values
  ('little_dreamer','Little Dreamer',499,1,false,null,1),
  ('family_wonder','Family Wonder',899,3,true,'Most Loved by Families',2),
  ('grand_adventure','Grand Adventure',1999,6,false,null,3)
on conflict (code) do update set base_cents=excluded.base_cents, name=excluded.name;

alter table public.subscriptions add column if not exists plan_id text references public.plans(code);

-- storage meter for the sidebar
create or replace view public.storage_usage as
  select coalesce(sum(bytes),0)::bigint as used_bytes from public.media_assets;

-- ---------------------------------------------------------------------------
-- 8. RLS — permission-driven
-- ---------------------------------------------------------------------------
alter table public.roles              enable row level security;
alter table public.permissions        enable row level security;
alter table public.role_permissions   enable row level security;
alter table public.user_permissions   enable row level security;
alter table public.story_categories   enable row level security;
alter table public.media_folders      enable row level security;
alter table public.media_assets       enable row level security;
alter table public.stories            enable row level security;
alter table public.story_files        enable row level security;
alter table public.story_stage_history enable row level security;
alter table public.collections        enable row level security;
alter table public.collection_stories enable row level security;
alter table public.cms_sections       enable row level security;
alter table public.ai_jobs            enable row level security;
alter table public.notifications      enable row level security;
alter table public.activity_logs      enable row level security;
alter table public.plans              enable row level security;

-- taxonomy: everyone reads; writes gated
create policy "read roles"  on public.roles for select using (true);
create policy "read perms"  on public.permissions for select using (true);
create policy "read roleperms" on public.role_permissions for select using (public.has_perm('view_dashboard'));
create policy "owner writes roles" on public.roles for all using (public.is_owner_v4()) with check (public.is_owner_v4());
create policy "owner writes roleperms" on public.role_permissions for all using (public.is_owner_v4()) with check (public.is_owner_v4());
-- only the Owner flips permission toggles; users may read their own
create policy "read own overrides" on public.user_permissions for select using (auth.uid()=user_id or public.is_owner_v4());
create policy "owner writes overrides" on public.user_permissions for all using (public.is_owner_v4()) with check (public.is_owner_v4());

create policy "read cats" on public.story_categories for select using (true);
create policy "manage cats" on public.story_categories for all using (public.has_perm('manage_categories')) with check (public.has_perm('manage_categories'));
create policy "read folders" on public.media_folders for select using (true);
create policy "manage folders" on public.media_folders for all using (public.has_perm('manage_media')) with check (public.has_perm('manage_media'));

-- media: staff read; upload gated by type; manage/delete gated
create policy "media read" on public.media_assets for select using (public.has_perm('view_dashboard'));
create policy "media insert" on public.media_assets for insert with check (
  (type='image' and public.has_perm('upload_images'))
  or (type='video' and public.has_perm('upload_videos'))
  or (type in ('audio','pdf') and (public.has_perm('manage_media') or public.has_perm('upload_stories')))
);
create policy "media update" on public.media_assets for update
  using (public.has_perm('manage_media') or uploaded_by=auth.uid())
  with check (public.has_perm('manage_media') or uploaded_by=auth.uid());
create policy "media delete" on public.media_assets for delete using (public.has_perm('manage_media'));

-- stories: public reads published; staff read all; writes per permission
create policy "stories public read" on public.stories for select
  using (stage='published' or public.has_perm('view_dashboard'));
create policy "stories insert" on public.stories for insert
  with check (public.has_perm('upload_stories') and author_id = auth.uid());
create policy "stories update" on public.stories for update
  using (public.has_perm('edit_stories') or (author_id=auth.uid() and stage in ('draft','submitted')))
  with check (public.has_perm('edit_stories') or author_id=auth.uid());
create policy "stories delete" on public.stories for delete using (public.has_perm('delete_stories'));

create policy "story files rw" on public.story_files for all using (
  public.has_perm('edit_stories')
  or exists(select 1 from public.stories s where s.id=story_id and s.author_id=auth.uid())
) with check (
  public.has_perm('edit_stories')
  or exists(select 1 from public.stories s where s.id=story_id and s.author_id=auth.uid())
);
create policy "history read" on public.story_stage_history for select using (public.has_perm('view_dashboard'));

create policy "collections read" on public.collections for select using (true);
create policy "collections manage" on public.collections for all using (public.has_perm('manage_collections')) with check (public.has_perm('manage_collections'));
create policy "collstories read" on public.collection_stories for select using (true);
create policy "collstories manage" on public.collection_stories for all using (public.has_perm('manage_collections')) with check (public.has_perm('manage_collections'));

-- CMS: staff read; edit_homepage writes drafts & publishes; manage_theme covers theme section via app checks
create policy "cms read" on public.cms_sections for select using (public.has_perm('view_dashboard'));
create policy "cms write" on public.cms_sections for update
  using (public.has_perm('edit_homepage')) with check (public.has_perm('edit_homepage'));

-- AI jobs: any dashboard user creates; creator + owner read
create policy "ai insert" on public.ai_jobs for insert with check (public.has_perm('view_dashboard') and created_by=auth.uid());
create policy "ai read" on public.ai_jobs for select using (created_by=auth.uid() or public.is_owner_v4());

create policy "notif own" on public.notifications for select using (auth.uid()=user_id);
create policy "notif update own" on public.notifications for update using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- activity log: any authed user INSERTs (via log_activity); viewing requires Manage Users
create policy "log insert" on public.activity_logs for insert with check (auth.uid() is not null);
create policy "log read" on public.activity_logs for select using (public.has_perm('manage_users'));

create policy "plans read" on public.plans for select using (true);
create policy "plans manage" on public.plans for all using (public.has_perm('manage_billing')) with check (public.has_perm('manage_billing'));

-- touch trigger (define here: this helper lived only in the retired v1 schema,
-- so the v2→v3→v4 chain must provide it itself — caught by local deploy test)
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists trg_stories_touch on public.stories;
create trigger trg_stories_touch before update on public.stories
  for each row execute function public.touch_updated_at();
