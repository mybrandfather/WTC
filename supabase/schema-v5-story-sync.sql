-- WonderTales Club — v5: connect the Studio publishing pipeline to the storefront.
-- Fixes the core MVP gap: a story reaching "published" on the Kanban did not
-- appear in /shop, was not purchasable, and had no reader.
-- Run AFTER schema-v4.sql. Idempotent, additive only — no existing data touched.

-- 1) Let Studio set a price + free/paid flag directly on the story
alter table public.stories add column if not exists price_cents int not null default 0 check (price_cents >= 0);
alter table public.stories add column if not exists is_free boolean not null default true;
alter table public.stories add column if not exists linked_product_id uuid references public.products(id) on delete set null;

-- 2) Resolve a story's cover image URL from its linked media_assets row (if any)
create or replace function public._story_cover_url(p_cover_media uuid, p_icon text)
returns text language sql stable as $$
  select coalesce(
    (select storage_path from public.media_assets where id = p_cover_media),
    null
  );
$$;

-- 3) Sync function: mirrors a story into `products` on publish, keeps it in sync
--    while published, and removes it from the shop on archive/unpublish.
create or replace function public.sync_story_to_product()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_product_id uuid;
  v_category_id uuid;
begin
  -- Published or Scheduled-in-the-past → ensure a live product row exists
  if new.stage in ('published') then
    select id into v_category_id from public.categories where slug = 'stories' limit 1;

    if new.linked_product_id is not null then
      update public.products set
        title        = new.title,
        slug         = new.slug,
        description  = new.description,
        cover_image  = public._story_cover_url(new.cover_media_id, new.icon),
        price_cents  = case when new.is_free then 0 else new.price_cents end,
        age_group    = new.age_group,
        status       = 'published',
        stream_url   = new.slug,   -- resolved to signed content at read-time via can_stream/story_text
        updated_at   = now()
      where id = new.linked_product_id;
    else
      insert into public.products (
        sku, type, category_id, title, slug, description, cover_image,
        price_cents, age_group, status, stream_url, created_by
      ) values (
        'story-' || new.id, 'ebook', v_category_id, new.title, new.slug, new.description,
        public._story_cover_url(new.cover_media_id, new.icon),
        case when new.is_free then 0 else new.price_cents end,
        new.age_group, 'published', new.slug, new.author_id
      )
      returning id into v_product_id;

      update public.stories set linked_product_id = v_product_id where id = new.id;
    end if;

  -- Archived or pulled back out of the pipeline → pull the product off the shop
  elsif new.stage = 'archived' and new.linked_product_id is not null then
    update public.products set status = 'archived', updated_at = now() where id = new.linked_product_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_story_to_product on public.stories;
create trigger trg_sync_story_to_product
  after update of stage on public.stories
  for each row execute function public.sync_story_to_product();

-- 4) A story published directly at insert-time (rare, but safe to cover)
drop trigger if exists trg_sync_story_to_product_ins on public.stories;
create trigger trg_sync_story_to_product_ins
  after insert on public.stories
  for each row when (new.stage = 'published')
  execute function public.sync_story_to_product();

-- 5) Serve the actual story text through the existing stream/download gate.
--    Preserves the original entitlement/subscription check (has_active_subscription +
--    entitlements) and adds one rule on top: price_cents = 0 stories are always
--    readable, free, no purchase or subscription required.
create or replace function public.can_stream(p_product uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_price int;
begin
  select price_cents into v_price from public.products where id = p_product;
  if v_price is not null and v_price = 0 then return true; end if;

  return public.has_active_subscription(auth.uid())
      or exists(select 1 from public.entitlements e
                where e.user_id = auth.uid() and e.product_id = p_product);
end;
$$;

-- 6) Ensure a "Stories" category exists for the sync above to file into
insert into public.categories (name, slug, type) values ('Stories', 'stories', 'ebook')
on conflict (slug) do nothing;

-- 7) Expose story_text through a view the reader can safely fetch
--    (keeps `products.file_url`/`stream_url` pattern intact for non-story products)
create or replace view public.story_reader_text as
select p.id as product_id, s.story_text
from public.products p
join public.stories s on s.linked_product_id = p.id;

alter view public.story_reader_text set (security_invoker = on);

-- 8) Contact form storage (the public /contact page needs somewhere real to write)
create table if not exists public.contact_messages (
  id         uuid primary key default uuid_generate_v4(),
  name       text not null,
  email      text not null,
  message    text not null,
  status     text not null default 'new' check (status in ('new','read','archived')),
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
drop policy if exists contact_insert_anyone on public.contact_messages;
create policy contact_insert_anyone on public.contact_messages for insert with check (true);
drop policy if exists contact_staff_read on public.contact_messages;
create policy contact_staff_read on public.contact_messages for select
  using (public.has_perm('view_dashboard'));
