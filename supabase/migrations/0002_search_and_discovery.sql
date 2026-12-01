-- =====================================================================
-- Curio: Phase 5, search and discovery
-- Run in Supabase: SQL Editor -> New query -> paste this whole file -> Run
--
-- A "migration" is a numbered change to the database. 0001 created the
-- tables; this one adds three functions. Run each migration exactly once,
-- in order. (Running this one twice is harmless: "create or replace".)
--
-- Why functions? Some questions are easiest to answer inside Postgres:
-- ranking search results, counting links per collection, picking a random
-- link. The API calls them with supabase.rpc("function_name", {...}).
--
-- All three are SECURITY INVOKER (the default): they run as the logged-in
-- user, so the Row Level Security policies from 0001 still apply and each
-- person only ever sees their own links.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Turn what someone typed into a prefix search query.
--   'choc cake'  ->  'choc:* & cake:*'
-- so results appear while you're still typing ("choc" finds "chocolate").
-- Anything that isn't a letter or digit is dropped, so the user can't
-- inject tsquery syntax.
-- ---------------------------------------------------------------------
create or replace function public.to_prefix_tsquery(input text)
returns tsquery
language sql
immutable
as $$
  select case
    when coalesce(trim(input), '') = '' then null
    else (
      select to_tsquery('simple', string_agg(word || ':*', ' & '))
      from regexp_split_to_table(lower(regexp_replace(input, '[^[:alnum:]]+', ' ', 'g')), '\s+') as word
      where word <> ''
    )
  end;
$$;


-- ---------------------------------------------------------------------
-- search_links: the library feed. Search + filters + sorting + paging in one query.
--
-- Every filter is optional (null = "don't filter by this").
-- Returns the matching links plus total_count: how many match in total,
-- so the app can say "23 results" while only loading 30 at a time.
-- ---------------------------------------------------------------------
create or replace function public.search_links(
  p_query        text    default null,
  p_collection   uuid    default null,
  p_unsorted     boolean default false,   -- only links with no collection
  p_content_type text    default null,
  p_favourites   boolean default false,
  p_archived     boolean default false,   -- false = normal library, true = the Archived page
  p_sort         text    default 'newest',-- 'newest' | 'oldest' | 'relevance'
  p_limit        integer default 30,
  p_offset       integer default 0
)
returns table (link public.links, total_count bigint)
language sql
stable
as $$
  with q as (select public.to_prefix_tsquery(p_query) as tsq)
  select
    l as link,
    count(*) over () as total_count  -- a "window function": counts all matches before LIMIT applies
  from public.links l, q
  where l.is_archived = p_archived
    and (q.tsq is null or l.search @@ q.tsq)
    and (p_collection is null or l.collection_id = p_collection)
    and (not p_unsorted or l.collection_id is null)
    and (p_content_type is null or l.content_type = p_content_type)
    and (not p_favourites or l.is_favourite)
  order by
    case when p_sort = 'relevance' and q.tsq is not null then ts_rank(l.search, q.tsq) end desc nulls last,
    case when p_sort = 'oldest' then l.created_at end asc,
    l.created_at desc,
    l.id  -- tie-breaker so paging is stable
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0);
$$;


-- ---------------------------------------------------------------------
-- collection_summaries: for the Collections page.
-- How many (non-archived) links each collection has, plus up to three
-- recent preview images for the tile.
-- ---------------------------------------------------------------------
create or replace function public.collection_summaries()
returns table (collection_id uuid, link_count bigint, preview_images text[])
language sql
stable
as $$
  select
    c.id,
    count(l.id) filter (where not l.is_archived),
    (
      select coalesce(array_agg(t.thumbnail_url), '{}')
      from (
        select thumbnail_url
        from public.links
        where collection_id = c.id and not is_archived and thumbnail_url is not null
        order by created_at desc
        limit 3
      ) t
    )
  from public.collections c
  left join public.links l on l.collection_id = c.id
  group by c.id;
$$;


-- ---------------------------------------------------------------------
-- pick_surprise: one random link, preferably one you've forgotten about.
-- Order of preference: never opened > not opened for 14+ days > anything.
-- p_exclude lets "Show another" avoid repeating the one you just saw.
-- ---------------------------------------------------------------------
create or replace function public.pick_surprise(p_exclude uuid default null)
returns setof public.links
language sql
volatile  -- random() gives a different answer each call
as $$
  select l.*
  from public.links l
  where not l.is_archived
    and (p_exclude is null or l.id <> p_exclude)
  order by
    case
      when l.last_opened_at is null then 0
      when l.last_opened_at < now() - interval '14 days' then 1
      else 2
    end,
    random()
  limit 1;
$$;


-- Logged-in users may call these; logged-out visitors may not.
revoke execute on function public.search_links(text, uuid, boolean, text, boolean, boolean, text, integer, integer) from public, anon;
revoke execute on function public.collection_summaries() from public, anon;
revoke execute on function public.pick_surprise(uuid) from public, anon;
grant execute on function public.search_links(text, uuid, boolean, text, boolean, boolean, text, integer, integer) to authenticated;
grant execute on function public.collection_summaries() to authenticated;
grant execute on function public.pick_surprise(uuid) to authenticated;
grant execute on function public.to_prefix_tsquery(text) to authenticated;
