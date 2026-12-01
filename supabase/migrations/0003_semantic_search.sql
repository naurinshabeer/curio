-- =====================================================================
-- Curio: AI part 1, semantic search ("search by meaning") and related links
-- Run in Supabase: SQL Editor -> New query -> paste this whole file -> Run
-- (after 0001 and 0002)
--
-- The idea: an AI model turns each link's text into an "embedding",
-- a list of 384 numbers that captures what the text is ABOUT. Texts about
-- similar things get similar numbers, even when they share no words:
-- "How to sleep better" ends up close to "Insomnia tips from doctors".
--
-- pgvector is a Postgres extension that stores these vectors and measures
-- how close two of them are. Supabase includes it; we just switch it on.
-- =====================================================================

create extension if not exists vector with schema extensions;


-- ---------------------------------------------------------------------
-- link_embeddings: one vector per link, in its own table.
-- Why not a column on links? Every API response that selects links would
-- then drag 384 numbers per link along for nothing. A separate table keeps
-- links lean and makes it easy to re-compute embeddings with a new model.
-- ---------------------------------------------------------------------

-- Lets link_embeddings reference (id, user_id) together, like collections in 0001
alter table public.links add constraint links_id_user_unique unique (id, user_id);

create table public.link_embeddings (
  link_id    uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  embedding  extensions.vector(384) not null,
  model      text not null,              -- which model made it, so we can re-embed if we switch
  updated_at timestamptz not null default now(),

  -- The embedding must belong to a link owned by the same user; deleting the link deletes it
  foreign key (link_id, user_id) references public.links (id, user_id) on delete cascade
);

create index link_embeddings_user_idx on public.link_embeddings (user_id);

-- An HNSW index makes "find the nearest vectors" fast on big tables
-- (it finds approximate neighbours without comparing against every row).
create index link_embeddings_hnsw_idx on public.link_embeddings
  using hnsw (embedding extensions.vector_cosine_ops);

alter table public.link_embeddings enable row level security;

create policy "link_embeddings: owner can read"   on public.link_embeddings for select to authenticated using ((select auth.uid()) = user_id);
create policy "link_embeddings: owner can insert" on public.link_embeddings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "link_embeddings: owner can update" on public.link_embeddings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "link_embeddings: owner can delete" on public.link_embeddings for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.link_embeddings to authenticated;


-- ---------------------------------------------------------------------
-- search_links, version 2: keyword search AND meaning search together
-- ("hybrid search"). Replaces the version from 0002.
--
-- A link matches if its words match (as before) OR its embedding is close
-- enough to the embedding of what you typed. matched_by tells the app which,
-- so it can mark "similar meaning" results.
--
-- How close is "close enough"? Measured on real titles with our model
-- (bge-small-en-v1.5), unrelated text still scores around 0.45, and a few
-- general articles score fairly well for almost any search. A fixed cut-off
-- either lets those in or keeps real matches out. So the rule is RELATIVE to
-- your own library: a meaning-only result must stand out from the rest.
--   - score at least p_min_similarity (0.5)
--   - be among the top p_max_meaning_results (12)
--   - with 8+ links: be at least p_min_zscore (1.75) standard deviations above
--     the average score of your links for this search ("stands out")
--   - with fewer links (too few for averages): be within 0.08 of the best match
-- Word matches are always included, as before.
-- ---------------------------------------------------------------------
drop function if exists public.search_links(text, uuid, boolean, text, boolean, boolean, text, integer, integer);

create or replace function public.search_links(
  p_query          text    default null,
  p_collection     uuid    default null,
  p_unsorted       boolean default false,
  p_content_type   text    default null,
  p_favourites     boolean default false,
  p_archived       boolean default false,
  p_sort           text    default 'newest',
  p_limit          integer default 30,
  p_offset         integer default 0,
  p_embedding      extensions.vector(384) default null,  -- the query's embedding, if the server made one
  p_min_similarity real    default 0.5,
  p_min_zscore     real    default 1.75,
  p_max_meaning_results integer default 12
)
returns table (link public.links, total_count bigint, matched_by text, similarity real)
language sql
stable
set search_path = public, extensions
as $$
  with q as (select public.to_prefix_tsquery(p_query) as tsq),
  candidates as (
    select
      l,
      (q.tsq is not null and l.search @@ q.tsq) as keyword_match,
      case when p_embedding is not null and e.embedding is not null
           then (1 - (e.embedding <=> p_embedding))::real end as sim,   -- <=> is cosine DISTANCE
      case when q.tsq is not null and l.search @@ q.tsq then ts_rank(l.search, q.tsq) else 0 end as rank
    from public.links l
    cross join q
    left join public.link_embeddings e on e.link_id = l.id
    where l.is_archived = p_archived
      and (p_collection is null or l.collection_id = p_collection)
      and (not p_unsorted or l.collection_id is null)
      and (p_content_type is null or l.content_type = p_content_type)
      and (not p_favourites or l.is_favourite)
  ),
  ranked as (
    select c.*,
      max(c.sim) over () as best_sim,                                      -- the closest match's score
      avg(c.sim) over () as mean_sim,                                      -- a typical score for this search
      stddev_pop(c.sim) over () as sd_sim,                                 -- how spread out the scores are
      count(c.sim) over () as n_with_embeddings,
      row_number() over (order by c.sim desc nulls last) as sim_position   -- 1 = closest
    from candidates c
  )
  select
    c.l as link,
    count(*) over () as total_count,
    case when c.keyword_match then 'keyword' when (select tsq from q) is not null then 'meaning' end as matched_by,
    c.sim as similarity
  from ranked c
  where (select tsq from q) is null           -- no search: everything that passed the filters
     or c.keyword_match                       -- the words match
     or (c.sim >= p_min_similarity                    -- or the meaning is close enough:
         and c.sim_position <= p_max_meaning_results
         and case
               when c.n_with_embeddings >= 8 and c.sd_sim > 0
                 then (c.sim - c.mean_sim) / c.sd_sim >= p_min_zscore      -- stands out from your library
               else c.sim >= c.best_sim - 0.08                              -- small library: near the best
             end)
  order by
    -- Best match: word matches get a boost, then meaning closeness, then keyword rank
    case when p_sort = 'relevance' and (select tsq from q) is not null
         then (case when c.keyword_match then 0.5 else 0 end) + coalesce(c.sim, 0) + c.rank end desc nulls last,
    case when p_sort = 'oldest' then (c.l).created_at end asc,
    (c.l).created_at desc,
    (c.l).id
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0);
$$;


-- ---------------------------------------------------------------------
-- related_links: "You also saved..." for the detail view.
-- The links whose embeddings are closest to this link's embedding.
-- ---------------------------------------------------------------------
create or replace function public.related_links(
  p_link_id        uuid,
  p_limit          integer default 4,
  p_min_similarity real    default 0.58
)
returns table (link public.links, similarity real)
language sql
stable
set search_path = public, extensions
as $$
  select l as link, (1 - (e.embedding <=> src.embedding))::real as similarity
  from public.link_embeddings src
  join public.link_embeddings e on e.link_id <> src.link_id
  join public.links l on l.id = e.link_id
  where src.link_id = p_link_id
    and not l.is_archived
    and 1 - (e.embedding <=> src.embedding) >= p_min_similarity
  order by e.embedding <=> src.embedding
  limit least(greatest(p_limit, 1), 20);
$$;


-- ---------------------------------------------------------------------
-- links_needing_embeddings: links with no embedding yet, or one made by an
-- older model. The server works through these in small batches ("backfill"),
-- so links saved before this migration become searchable by meaning too.
-- ---------------------------------------------------------------------
create or replace function public.links_needing_embeddings(p_model text, p_limit integer default 25)
returns table (id uuid, title text, description text, notes text, domain text, site_name text, remaining bigint)
language sql
stable
as $$
  select l.id, l.title, l.description, l.notes, l.domain, l.site_name, count(*) over () as remaining
  from public.links l
  left join public.link_embeddings e on e.link_id = l.id
  where e.link_id is null or e.model <> p_model
  order by l.created_at desc
  limit least(greatest(p_limit, 1), 100);
$$;


revoke execute on function public.search_links(text, uuid, boolean, text, boolean, boolean, text, integer, integer, extensions.vector, real, real, integer) from public, anon;
revoke execute on function public.related_links(uuid, integer, real) from public, anon;
revoke execute on function public.links_needing_embeddings(text, integer) from public, anon;
grant execute on function public.search_links(text, uuid, boolean, text, boolean, boolean, text, integer, integer, extensions.vector, real, real, integer) to authenticated;
grant execute on function public.related_links(uuid, integer, real) to authenticated;
grant execute on function public.links_needing_embeddings(text, integer) to authenticated;
