-- ============================================================================
--  WonderTales — Schema v3: Multi-User Digital Publishing Company
--  Apply AFTER schema.sql (v2). Additive migration.
--  Adds: staff roles + RBAC, publishing workflow, new product taxonomy,
--        character/series universe, multi-format product files, marketing
--        (referral/affiliate), support tickets, and the RLS role matrix.
--
--  ROLE MATRIX (enforced by RLS below, not the client):
--   super_admin        full control incl. financials & team
--   content_manager    approve/publish/edit ALL content, categories; NO financials
--   book_creator       own story_book products only; NO financials
--   audiobook_creator  own audiobook products only; NO financials
--   puzzle_creator     own puzzle_book products only; NO financials
--   sticker_creator    own sticker_pack products only; NO financials
--   (customer)         null staff role; storefront + own account only
-- ============================================================================

-- ---------- new enums ----------
do $$ begin
  create type staff_role as enum
    ('super_admin','content_manager','book_creator','audiobook_creator','puzzle_creator','sticker_creator');
  create type workflow_stage as enum
    ('idea','writing','illustration','audio_production','review','ready_for_upload','pending_approval','published');
  create type ticket_status as enum ('open','pending','resolved','closed');
  create type file_kind as enum ('epub','pdf','mp3','zip','png','preview','cover');
exception when duplicate_object then null; end $$;

-- extend product_type taxonomy (audiobook already exists from v2)
alter type product_type add value if not exists 'story_book';
alter type product_type add value if not exists 'puzzle_book';
alter type product_type add value if not exists 'sticker_pack';

-- If this whole file runs inside one transaction (e.g. the Supabase SQL editor),
-- newly-added enum values aren't yet visible to function-body validation. Disabling
-- that check lets role_product_type() (which references the new values) be created.
-- If you prefer, run the three ALTER TYPE lines above on their own first, then the rest.
set check_function_bodies = off;

-- ---------- profiles: attach a staff role ----------
alter table public.profiles add column if not exists staff_role staff_role;        -- null = customer
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists bio text;
-- keep is_admin in sync for back-compat: super_admin implies is_admin
update public.profiles set is_admin = true where staff_role = 'super_admin';

-- ---------- RBAC helper functions ----------
create or replace function public.current_role() returns staff_role
  language sql stable as $$ select staff_role from public.profiles where id = auth.uid() $$;

create or replace function public.has_role(roles staff_role[]) returns boolean
  language sql stable as $$ select public.current_role() = any(roles) $$;

create or replace function public.is_super_admin() returns boolean
  language sql stable as $$ select public.current_role() = 'super_admin' $$;

create or replace function public.can_manage_content() returns boolean
  language sql stable as $$ select public.current_role() in ('super_admin','content_manager') $$;

-- which product_type may each creator role own
create or replace function public.role_product_type(r staff_role) returns product_type
  language sql immutable as $$
  select case r
    when 'book_creator' then 'story_book'::product_type
    when 'audiobook_creator' then 'audiobook'::product_type
    when 'puzzle_creator' then 'puzzle_book'::product_type
    when 'sticker_creator' then 'sticker_pack'::product_type
  end $$;

-- ---------- characters & series universe ----------
create table if not exists public.characters (
  id          uuid primary key default uuid_generate_v4(),
  slug        text unique not null,
  name        text not null,
  species     text,
  tagline     text,
  bio         text,
  avatar      text,
  sort_order  int not null default 0
);
insert into public.characters(slug,name,species,tagline,sort_order) values
  ('pip-the-fox','Pip the Fox','fox','Curious and brave',1),
  ('luna-the-owl','Luna the Owl','owl','Wise and dreamy',2),
  ('benny-the-bear','Benny the Bear','bear','Gentle and strong',3),
  ('daisy-the-rabbit','Daisy the Rabbit','rabbit','Playful and kind',4)
on conflict (slug) do nothing;

create table if not exists public.series (
  id          uuid primary key default uuid_generate_v4(),
  slug        text unique not null,
  title       text not null,
  description text,
  cover_image text,
  character_id uuid references public.characters(id) on delete set null
);

-- ---------- products: publishing + taxonomy columns ----------
alter table public.products add column if not exists workflow_stage workflow_stage not null default 'idea';
alter table public.products add column if not exists series_id uuid references public.series(id) on delete set null;
alter table public.products add column if not exists reading_level text;     -- books
alter table public.products add column if not exists narrator text;          -- audiobooks
alter table public.products add column if not exists duration_seconds int;    -- audiobooks
alter table public.products add column if not exists difficulty text;         -- puzzles
alter table public.products add column if not exists approved_by uuid references public.profiles(id);
alter table public.products add column if not exists approved_at timestamptz;
create index if not exists idx_products_creator on public.products(created_by);
create index if not exists idx_products_stage on public.products(workflow_stage);

create table if not exists public.product_characters (
  product_id   uuid not null references public.products(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  primary key (product_id, character_id)
);

-- multi-format files (epub/pdf/mp3/zip/png/preview/cover). Master files live in
-- the 'protected' storage bucket; previews/covers in 'public'.
create table if not exists public.product_files (
  id          uuid primary key default uuid_generate_v4(),
  product_id  uuid not null references public.products(id) on delete cascade,
  kind        file_kind not null,
  storage_path text not null,
  bucket      text not null default 'protected',
  bytes       bigint,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists idx_files_product on public.product_files(product_id);

-- workflow history (audit trail of stage transitions)
create table if not exists public.workflow_history (
  id          bigint generated always as identity primary key,
  product_id  uuid not null references public.products(id) on delete cascade,
  from_stage  workflow_stage,
  to_stage    workflow_stage not null,
  actor_id    uuid references public.profiles(id),
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_wfh_product on public.workflow_history(product_id);

-- ---------- marketing: referral + affiliate + campaigns + tickets ----------
create table if not exists public.referrals (
  id           uuid primary key default uuid_generate_v4(),
  referrer_id  uuid not null references public.profiles(id) on delete cascade,
  code         text unique not null,
  referred_email text,
  converted    boolean not null default false,
  reward_cents int not null default 0,
  created_at   timestamptz not null default now()
);
create table if not exists public.affiliates (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  code          text unique not null,
  commission_bps int not null default 2000,            -- 20%
  clicks        int not null default 0,
  conversions   int not null default 0,
  earnings_cents int not null default 0,
  approved      boolean not null default false,
  created_at    timestamptz not null default now()
);
create table if not exists public.email_campaigns (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  subject     text not null,
  body_html   text,
  segment     text not null default 'all',
  status      text not null default 'draft',
  scheduled_at timestamptz,
  sent_count  int not null default 0,
  created_by  uuid references public.profiles(id),
  created_at  timestamptz not null default now()
);
create table if not exists public.support_tickets (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references public.profiles(id) on delete set null,
  email       text not null,
  subject     text not null,
  body        text not null,
  status      ticket_status not null default 'open',
  assigned_to uuid references public.profiles(id),
  created_at  timestamptz not null default now()
);

-- ============================================================================
--  RLS — the role matrix
-- ============================================================================
alter table public.characters        enable row level security;
alter table public.series             enable row level security;
alter table public.product_characters enable row level security;
alter table public.product_files      enable row level security;
alter table public.workflow_history   enable row level security;
alter table public.referrals          enable row level security;
alter table public.affiliates         enable row level security;
alter table public.email_campaigns    enable row level security;
alter table public.support_tickets    enable row level security;

-- public read for universe taxonomy
create policy "read characters" on public.characters for select using (true);
create policy "read series"     on public.series for select using (true);
create policy "manage characters" on public.characters for all using (public.can_manage_content()) with check (public.can_manage_content());
create policy "manage series"     on public.series for all using (public.can_manage_content()) with check (public.can_manage_content());

-- PRODUCTS — replace the v2 admin-write policy with role-aware policies.
drop policy if exists "admin write products" on public.products;
drop policy if exists "read live products" on public.products;

-- read: public sees live; creators see their OWN (any stage); managers see ALL
create policy "products read" on public.products for select using (
  status = 'published'
  or (status = 'scheduled' and publish_at <= now())
  or public.can_manage_content()
  or created_by = auth.uid()
);
-- insert: a creator may create only their allowed type, owned by them, starting pre-publish
create policy "creator insert own" on public.products for insert with check (
  public.can_manage_content()
  or (created_by = auth.uid() and type = public.role_product_type(public.current_role()))
);
-- update: creators edit their own UNLESS already published (locks after publish);
-- managers edit anything (incl. publish).
create policy "creator update own" on public.products for update using (
  public.can_manage_content()
  or (created_by = auth.uid() and status <> 'published')
) with check (
  public.can_manage_content()
  or (created_by = auth.uid() and type = public.role_product_type(public.current_role()))
);
create policy "manager delete products" on public.products for delete using (public.can_manage_content());

-- product_files: owner of the product (creator) or managers
create policy "files read" on public.product_files for select using (
  public.can_manage_content()
  or exists(select 1 from public.products p where p.id = product_id and p.created_by = auth.uid())
);
create policy "files write" on public.product_files for all using (
  public.can_manage_content()
  or exists(select 1 from public.products p where p.id = product_id and p.created_by = auth.uid())
) with check (
  public.can_manage_content()
  or exists(select 1 from public.products p where p.id = product_id and p.created_by = auth.uid())
);

create policy "pc write" on public.product_characters for all using (
  public.can_manage_content()
  or exists(select 1 from public.products p where p.id = product_id and p.created_by = auth.uid())
) with check (true);
create policy "pc read" on public.product_characters for select using (true);

-- workflow history: managers all; creators their own products
create policy "wfh read" on public.workflow_history for select using (
  public.can_manage_content()
  or exists(select 1 from public.products p where p.id = product_id and p.created_by = auth.uid())
);
create policy "wfh insert" on public.workflow_history for insert with check (
  public.can_manage_content()
  or exists(select 1 from public.products p where p.id = product_id and p.created_by = auth.uid())
);

-- FINANCIALS: lock orders/subscriptions to super_admin among staff.
-- (Creators & content managers get NO read access to revenue.)
create policy "super admin reads orders" on public.orders for select using (public.is_super_admin());
create policy "super admin reads subs" on public.subscriptions for select using (public.is_super_admin());

-- marketing/support
create policy "own referrals" on public.referrals for all using (auth.uid()=referrer_id or public.is_super_admin()) with check (auth.uid()=referrer_id or public.is_super_admin());
create policy "own affiliate" on public.affiliates for all using (auth.uid()=user_id or public.is_super_admin()) with check (auth.uid()=user_id or public.is_super_admin());
create policy "campaigns staff" on public.email_campaigns for all using (public.can_manage_content() or public.is_super_admin()) with check (public.can_manage_content() or public.is_super_admin());
create policy "tickets own or staff" on public.support_tickets for select using (auth.uid()=user_id or public.is_super_admin() or public.can_manage_content());
create policy "tickets create" on public.support_tickets for insert with check (true);

-- ---------- workflow transition (security definer; validates role) ----------
create or replace function public.advance_workflow(p_product uuid, p_to workflow_stage, p_note text default null)
returns void language plpgsql security definer set search_path=public as $$
declare v_from workflow_stage; v_creator uuid; v_role staff_role;
begin
  select workflow_stage, created_by into v_from, v_creator from products where id = p_product;
  v_role := current_role();
  -- only the owning creator or a content manager/super admin may move stages
  if not (v_role in ('super_admin','content_manager') or v_creator = auth.uid()) then
    raise exception 'not authorized to change workflow';
  end if;
  -- only managers may move into 'published' (approval gate)
  if p_to = 'published' and v_role not in ('super_admin','content_manager') then
    raise exception 'only content managers can publish';
  end if;
  update products set
    workflow_stage = p_to,
    status = case when p_to = 'published' then 'published'::product_status else status end,
    approved_by = case when p_to = 'published' then auth.uid() else approved_by end,
    approved_at = case when p_to = 'published' then now() else approved_at end
  where id = p_product;
  insert into workflow_history(product_id, from_stage, to_stage, actor_id, note)
    values (p_product, v_from, p_to, auth.uid(), p_note);
end $$;

-- ---------- creator sales (COUNTS ONLY — no revenue exposed) ----------
create or replace function public.creator_sales_counts()
returns table(product_id uuid, title text, units bigint) language sql stable security definer as $$
  select p.id, p.title, count(oi.id)
  from products p left join order_items oi on oi.product_id = p.id
  where p.created_by = auth.uid()
  group by p.id, p.title;
$$;
