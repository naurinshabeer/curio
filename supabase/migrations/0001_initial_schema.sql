-- =====================================================================
-- Curio: initial schema
-- Run in Supabase: Dashboard -> SQL Editor -> paste -> Run   (Phase 2)
-- =====================================================================

-- ---------------------------------------------------------------------
-- profiles: one row per user, linked 1:1 to Supabase's auth.users
-- ---------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- collections: user-defined "drawers"
-- ---------------------------------------------------------------------
create table public.collections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  description text check (char_length(description) <= 280),
  color       text not null default 'slate'
              check (color in ('moss','plum','lagoon','ochre','brick','cobalt','rose','slate')),
  -- words that help the rule-based categoriser match links to this collection
  keywords    text[] not null default '{}',
  position    integer not null default 0,           -- manual ordering, later
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  -- Needed so links can reference (id, user_id) together (see links below)
  unique (id, user_id)
);

-- A user can't have two collections called "Food" / "food"
create unique index collections_user_name_unique
  on public.collections (user_id, lower(btrim(name)));

-- ---------------------------------------------------------------------
-- links: everything you save
-- ---------------------------------------------------------------------
create table public.links (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  collection_id   uuid,                                -- null = unsorted
  url             text not null check (url ~* '^https?://' and char_length(url) <= 2048),
  title           text not null check (char_length(title) between 1 and 300),
  description     text check (char_length(description) <= 1000),
  thumbnail_url   text check (thumbnail_url is null or thumbnail_url ~* '^https?://'),
  thumbnail_width  integer,                            -- from og:image:width, helps masonry
  thumbnail_height integer,
  domain          text not null,
  site_name       text,
  -- A CHECK constraint (rather than a Postgres ENUM) is easier to extend later
  content_type    text not null default 'website'
                  check (content_type in ('article','video','recipe','discussion','website','image','tool','other')),
  -- how the collection was chosen: by the categoriser, by the user, or not at all
  category_source text check (category_source in ('auto','manual')),
  notes           text check (char_length(notes) <= 5000),
  is_favourite    boolean not null default false,
  is_archived     boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  last_opened_at  timestamptz,
  open_count      integer not null default 0,

  -- Full-text search document, maintained automatically by Postgres.
  -- Title matters most (A), then description (B), then notes and domain (C).
  search tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(notes, '') || ' ' || domain), 'C')
  ) stored,

  -- Composite foreign key: the collection must belong to the SAME user.
  -- Without this, a crafted request could file a link into someone else's collection id.
  -- On delete, only collection_id is cleared (Postgres 15+ column list), so the link
  -- becomes "unsorted" instead of being deleted.
  foreign key (collection_id, user_id)
    references public.collections (id, user_id)
    on delete set null (collection_id)
);

-- Saving the same URL twice is allowed for now, but this index makes
-- "you already saved this" checks fast.
create index links_user_url_idx      on public.links (user_id, url);
-- The home feed: newest first, per user
create index links_user_created_idx  on public.links (user_id, created_at desc) where not is_archived;
-- Browsing a collection
create index links_collection_idx    on public.links (user_id, collection_id, created_at desc);
-- Favourites view
create index links_favourite_idx     on public.links (user_id, created_at desc) where is_favourite;
-- Full-text search
create index links_search_idx        on public.links using gin (search);

-- ---------------------------------------------------------------------
-- Future-proofing (not used yet): tags with many-to-many membership.
-- Uncomment when tagging / multiple collections per link is introduced.
-- ---------------------------------------------------------------------
-- create table public.tags (
--   id uuid primary key default gen_random_uuid(),
--   user_id uuid not null references auth.users (id) on delete cascade,
--   name text not null,
--   unique (user_id, name)
-- );
-- create table public.link_tags (
--   link_id uuid not null references public.links (id) on delete cascade,
--   tag_id  uuid not null references public.tags (id) on delete cascade,
--   primary key (link_id, tag_id)
-- );

-- ---------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at    before update on public.profiles    for each row execute function public.set_updated_at();
create trigger collections_updated_at before update on public.collections for each row execute function public.set_updated_at();
create trigger links_updated_at       before update on public.links       for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Create a profile automatically when someone signs up
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Row Level Security: every row is private to its owner.
-- auth.uid() is the id of the user whose JWT made the request.
-- (select auth.uid()) is wrapped in a subquery so Postgres evaluates it once per query.
-- ---------------------------------------------------------------------
alter table public.profiles    enable row level security;
alter table public.collections enable row level security;
alter table public.links       enable row level security;

create policy "profiles: owner can read"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: owner can update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "collections: owner can read"   on public.collections for select to authenticated using ((select auth.uid()) = user_id);
create policy "collections: owner can insert" on public.collections for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "collections: owner can update" on public.collections for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "collections: owner can delete" on public.collections for delete to authenticated using ((select auth.uid()) = user_id);

create policy "links: owner can read"   on public.links for select to authenticated using ((select auth.uid()) = user_id);
create policy "links: owner can insert" on public.links for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "links: owner can update" on public.links for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "links: owner can delete" on public.links for delete to authenticated using ((select auth.uid()) = user_id);
