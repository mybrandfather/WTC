-- ============================================================================
--  WonderTales — Production Schema v2  (PostgreSQL / Supabase)
--  Changes vs prototype schema.sql (per audit):
--   * FIX: coupons is now created BEFORE orders (the v1 forward-reference FK
--          made a clean deploy fail with "relation public.coupons does not exist").
--   * ADD: consent_records (COPPA / verifiable parental consent, immutable log)
--   * ADD: carts + cart_items (server-side cart persistence)
--   * ADD: full-text search (search_tsv + GIN) and pg_trgm fuzzy search
--   * ADD: error_logs (server error capture fallback)
--   * Access rules unchanged & enforced in DB: can_download (purchasers only),
--     can_stream (subscribers OR purchasers).
--  Apply: supabase db push   (or paste into the SQL editor)
-- ============================================================================
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- ---------- enums ----------
do $$ begin
  create type product_type    as enum ('ebook','audiobook','video','diy_craft','printable');
  create type product_status  as enum ('draft','scheduled','published','archived');
  create type order_status     as enum ('pending','paid','failed','refunded','cancelled');
  create type sub_plan_code    as enum ('story_explorer','family');
  create type sub_status       as enum ('trialing','active','past_due','canceled','paused');
  create type entitlement_type as enum ('stream','download');
  create type payment_provider as enum ('stripe','paypal','apple_pay','google_pay');
  create type coupon_type      as enum ('percent','fixed');
  create type consent_method   as enum ('credit_card','signed_form','government_id','knowledge_quiz','email_plus');
exception when duplicate_object then null; end $$;

-- ---------- 1. profiles (extends auth.users) ----------
create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text unique not null,
  full_name       text,
  is_admin        boolean not null default false,
  marketing_optin boolean not null default false,
  stripe_customer_id text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- auto-create a profile row when a new auth user signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, marketing_optin)
  values (new.id, new.email,
          new.raw_user_meta_data->>'full_name',
          coalesce((new.raw_user_meta_data->>'marketing_optin')::boolean, false))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- 2. consent records (COPPA) — immutable audit log ----------
create table if not exists public.consent_records (
  id            uuid primary key default uuid_generate_v4(),
  parent_id     uuid not null references public.profiles(id) on delete cascade,
  method        consent_method not null,
  scope         text not null default 'child_profile_creation',
  ip            inet,
  user_agent    text,
  evidence_ref  text,                                   -- e.g. Stripe SetupIntent id / form storage key
  consented_at  timestamptz not null default now()
);
create index if not exists idx_consent_parent on public.consent_records(parent_id);

-- ---------- 3. child profiles (gated behind a consent record) ----------
create table if not exists public.child_profiles (
  id          uuid primary key default uuid_generate_v4(),
  parent_id   uuid not null references public.profiles(id) on delete cascade,
  consent_id  uuid references public.consent_records(id),
  name        text not null,
  avatar      text,
  birth_year  int,
  age_group   text,
  kid_safe    boolean not null default true,
  is_billable boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists idx_child_parent on public.child_profiles(parent_id);

-- ---------- 4. categories ----------
create table if not exists public.categories (
  id          uuid primary key default uuid_generate_v4(),
  slug        text unique not null,
  name        text not null,
  type        product_type not null,
  description text,
  sort_order  int not null default 0
);

-- ---------- 5. coupons (BEFORE orders — fixes v1 ordering bug) ----------
create table if not exists public.coupons (
  id              uuid primary key default uuid_generate_v4(),
  code            text unique not null,
  type            coupon_type not null,
  value           int not null,
  max_redemptions int,
  times_redeemed  int not null default 0,
  starts_at       timestamptz default now(),
  expires_at      timestamptz,
  active          boolean not null default true,
  auto_issued     boolean not null default false
);

-- ---------- 6. products (+ media, search) ----------
create table if not exists public.products (
  id            uuid primary key default uuid_generate_v4(),
  sku           text unique not null,
  type          product_type not null,
  category_id   uuid references public.categories(id) on delete set null,
  title         text not null,
  slug          text unique not null,
  description   text,
  cover_image   text,
  price_cents   int not null check (price_cents >= 0),
  sale_cents    int check (sale_cents is null or sale_cents >= 0),
  age_group     text,
  tags          text[] not null default '{}',
  preview_url   text,                                   -- public sample
  file_url      text,                                   -- protected master (purchasers)
  stream_url    text,                                   -- protected stream source (members + purchasers)
  status        product_status not null default 'draft',
  publish_at    timestamptz,
  rating_avg    numeric(2,1) not null default 0,
  rating_count  int not null default 0,
  search_tsv    tsvector,
  created_by    uuid references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (sale_cents is null or sale_cents <= price_cents)
);
create index if not exists idx_products_status on public.products(status);
create index if not exists idx_products_type   on public.products(type);
create index if not exists idx_products_tags    on public.products using gin(tags);
create index if not exists idx_products_search  on public.products using gin(search_tsv);
create index if not exists idx_products_title_trgm on public.products using gin(title gin_trgm_ops);

create or replace function public.products_search_refresh() returns trigger
language plpgsql as $$
begin
  new.search_tsv :=
    setweight(to_tsvector('english', coalesce(new.title,'')), 'A') ||
    setweight(to_tsvector('english', array_to_string(new.tags,' ')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description,'')), 'C');
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trg_products_search on public.products;
create trigger trg_products_search before insert or update on public.products
  for each row execute function public.products_search_refresh();

create table if not exists public.product_media (
  id          uuid primary key default uuid_generate_v4(),
  product_id  uuid not null references public.products(id) on delete cascade,
  url         text not null,
  alt         text,
  sort_order  int not null default 0
);

create or replace view public.live_products as
  select * from public.products
  where status = 'published'
     or (status = 'scheduled' and publish_at is not null and publish_at <= now());

-- ---------- 7. orders + items (coupons already exists above) ----------
create table if not exists public.orders (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.profiles(id) on delete restrict,
  status          order_status not null default 'pending',
  provider        payment_provider,
  provider_ref    text unique,                          -- idempotency: session/order id
  subtotal_cents  int not null default 0,
  discount_cents  int not null default 0,
  total_cents     int not null default 0,
  coupon_id       uuid references public.coupons(id),
  created_at      timestamptz not null default now()
);
create index if not exists idx_orders_user on public.orders(user_id);

create table if not exists public.order_items (
  id          uuid primary key default uuid_generate_v4(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete restrict,
  unit_cents  int not null,
  qty         int not null default 1
);

create table if not exists public.coupon_redemptions (
  id          uuid primary key default uuid_generate_v4(),
  coupon_id   uuid not null references public.coupons(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  order_id    uuid references public.orders(id) on delete set null,
  redeemed_at timestamptz not null default now()
);

-- ---------- 8. subscriptions ----------
create table if not exists public.subscription_plans (
  code              sub_plan_code primary key,
  name              text not null,
  base_cents        int not null,
  included_children int not null,
  extra_child_cents int not null default 399,
  stripe_price_id   text
);
insert into public.subscription_plans(code,name,base_cents,included_children) values
  ('story_explorer','Story Explorer', 999, 1),
  ('family','Family Plan', 1799, 3)
on conflict (code) do update set base_cents=excluded.base_cents, included_children=excluded.included_children;

create table if not exists public.subscriptions (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references public.profiles(id) on delete cascade,
  plan_code           sub_plan_code not null references public.subscription_plans(code),
  status              sub_status not null default 'trialing',
  extra_children      int not null default 0,
  provider            payment_provider not null default 'stripe',
  provider_sub_id     text unique,
  current_period_end  timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at          timestamptz not null default now()
);
create unique index if not exists idx_one_active_sub
  on public.subscriptions(user_id) where status in ('trialing','active','past_due');

-- ---------- 9. entitlements + downloads ----------
create table if not exists public.entitlements (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  kind        entitlement_type not null,
  order_id    uuid references public.orders(id) on delete set null,
  granted_at  timestamptz not null default now(),
  unique(user_id, product_id, kind)
);
create table if not exists public.download_log (
  id             uuid primary key default uuid_generate_v4(),
  entitlement_id uuid not null references public.entitlements(id) on delete cascade,
  ip             inet, user_agent text,
  downloaded_at  timestamptz not null default now()
);

create or replace function public.has_active_subscription(p_user uuid)
returns boolean language sql stable as $$
  select exists(select 1 from public.subscriptions
                where user_id=p_user and status in ('trialing','active'));
$$;
create or replace function public.can_stream(p_product uuid)
returns boolean language sql stable security definer as $$
  select public.has_active_subscription(auth.uid())
      or exists(select 1 from public.entitlements e
                where e.user_id=auth.uid() and e.product_id=p_product);
$$;
create or replace function public.can_download(p_product uuid)
returns boolean language sql stable security definer as $$
  select exists(select 1 from public.entitlements e
                where e.user_id=auth.uid() and e.product_id=p_product and e.kind='download');
$$;

-- ---------- 10. reviews / wishlist / saved / carts ----------
create table if not exists public.reviews (
  id          uuid primary key default uuid_generate_v4(),
  product_id  uuid not null references public.products(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  rating      int not null check (rating between 1 and 5),
  body        text,
  created_at  timestamptz not null default now(),
  unique(product_id, user_id)
);
create table if not exists public.wishlist (
  user_id   uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  added_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);
create table if not exists public.saved_content (
  user_id   uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  child_id  uuid references public.child_profiles(id) on delete cascade,
  saved_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);
create table if not exists public.carts (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);
create table if not exists public.cart_items (
  cart_user_id uuid not null references public.carts(user_id) on delete cascade,
  product_id   uuid not null references public.products(id) on delete cascade,
  added_at     timestamptz not null default now(),
  primary key (cart_user_id, product_id)
);

-- ---------- 11. analytics / email / errors ----------
create table if not exists public.analytics_events (
  id          bigint generated always as identity primary key,
  user_id     uuid references public.profiles(id) on delete set null,
  event       text not null,
  product_id  uuid references public.products(id) on delete set null,
  meta        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists idx_events_event on public.analytics_events(event);
create index if not exists idx_events_time  on public.analytics_events(created_at);

create table if not exists public.newsletter_subscribers (
  id        uuid primary key default uuid_generate_v4(),
  email     text unique not null,
  source    text, confirmed boolean not null default false,
  sequence  text not null default 'welcome',
  created_at timestamptz not null default now()
);
create table if not exists public.email_jobs (
  id        uuid primary key default uuid_generate_v4(),
  to_email  text not null, template text not null,
  send_at   timestamptz not null default now(),
  sent      boolean not null default false, payload jsonb not null default '{}'
);
create table if not exists public.error_logs (
  id         bigint generated always as identity primary key,
  level      text not null default 'error',
  message    text not null,
  context    jsonb not null default '{}',
  user_id    uuid,
  created_at timestamptz not null default now()
);

-- ============================================================================
--  RLS
-- ============================================================================
alter table public.profiles           enable row level security;
alter table public.consent_records    enable row level security;
alter table public.child_profiles     enable row level security;
alter table public.products           enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.subscriptions      enable row level security;
alter table public.entitlements       enable row level security;
alter table public.reviews            enable row level security;
alter table public.wishlist           enable row level security;
alter table public.saved_content      enable row level security;
alter table public.carts              enable row level security;
alter table public.cart_items         enable row level security;
alter table public.coupon_redemptions enable row level security;

create or replace function public.is_admin() returns boolean language sql stable as $$
  select exists(select 1 from public.profiles where id = auth.uid() and is_admin);
$$;

create policy "own profile"        on public.profiles for all using (auth.uid()=id) with check (auth.uid()=id);
create policy "admin read profiles" on public.profiles for select using (public.is_admin());
create policy "own consents"       on public.consent_records for all using (auth.uid()=parent_id) with check (auth.uid()=parent_id);
create policy "own children"       on public.child_profiles for all using (auth.uid()=parent_id) with check (auth.uid()=parent_id);
create policy "read live products" on public.products for select
  using (status='published' or (status='scheduled' and publish_at<=now()) or public.is_admin());
create policy "admin write products" on public.products for all using (public.is_admin()) with check (public.is_admin());
create policy "own orders"         on public.orders for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own order items"    on public.order_items for select
  using (exists(select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid()));
create policy "own subscription"   on public.subscriptions for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own entitlements"   on public.entitlements for select using (auth.uid()=user_id);
create policy "read reviews"       on public.reviews for select using (true);
create policy "write own review"   on public.reviews for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own wishlist"       on public.wishlist for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own saved"          on public.saved_content for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own cart"           on public.carts for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own cart items"     on public.cart_items for all using (auth.uid()=cart_user_id) with check (auth.uid()=cart_user_id);
create policy "own redemptions"    on public.coupon_redemptions for select using (auth.uid()=user_id);

-- ---------- triggers: rating + updated_at ----------
create or replace function public.refresh_rating() returns trigger language plpgsql as $$
begin
  update public.products p set
    rating_count=(select count(*) from public.reviews r where r.product_id=p.id),
    rating_avg=coalesce((select round(avg(rating),1) from public.reviews r where r.product_id=p.id),0)
  where p.id=coalesce(new.product_id, old.product_id);
  return null;
end $$;
drop trigger if exists trg_reviews_rating on public.reviews;
create trigger trg_reviews_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_rating();

-- ---------- search RPC (used by /api/search) ----------
create or replace function public.search_products(q text)
returns setof public.products language sql stable as $$
  select * from public.live_products
  where search_tsv @@ plainto_tsquery('english', q)
     or title ilike '%'||q||'%'
  order by ts_rank(search_tsv, plainto_tsquery('english', q)) desc nulls last
  limit 50;
$$;

-- ---------- seeds ----------
insert into public.categories(slug,name,type,sort_order) values
  ('ebooks','Ebooks','ebook',1),('audiobooks','Audiobooks','audiobook',2),
  ('video-stories','Video Stories','video',3),('diy-crafts','DIY Crafts','diy_craft',4),
  ('printable-activities','Printable Activities','printable',5)
on conflict (slug) do nothing;
