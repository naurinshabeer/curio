-- =====================================================================
-- 0006: AI search keywords
--
-- The small embedding model is weak at one-word searches: "sweet" scores a
-- brownie recipe about as close as an unrelated article. So when a link is
-- saved, a language model writes ~10 words people might search for it by
-- ("dessert, sweet, baking, chocolate, treat"). They're stored here and
-- searched like normal words. This technique is called "document expansion".
--
-- Run this once in the Supabase SQL editor, after 0001-0005.
-- =====================================================================

-- null = not generated yet (the background catch-up will do it)
-- ''   = generated, but the model had nothing useful to add
alter table public.links add column if not exists ai_keywords text;

-- The full-text search column is "generated": Postgres computes it from other
-- columns. A generated column's formula can't be edited, so drop it and add it
-- back with the keywords included, at weight D (the lowest), so a match in the
-- title (A) or description (B) still ranks above a keyword-only match.
drop index if exists public.links_search_idx;
alter table public.links drop column if exists search;
alter table public.links add column search tsvector generated always as (
  setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(notes, '') || ' ' || domain), 'C') ||
  setweight(to_tsvector('simple', coalesce(ai_keywords, '')), 'D')
) stored;
create index links_search_idx on public.links using gin (search);


-- links_needing_embeddings now also returns the keywords, so a re-embed
-- (for example after a model change) keeps them in the embedding text.
-- Its return type changes, which "create or replace" can't do: drop it first.
drop function if exists public.links_needing_embeddings(text, integer);
create function public.links_needing_embeddings(p_model text, p_limit integer default 25)
returns table (id uuid, title text, description text, notes text, domain text, site_name text, ai_keywords text, remaining bigint)
language sql
stable
as $$
  select l.id, l.title, l.description, l.notes, l.domain, l.site_name, l.ai_keywords, count(*) over () as remaining
  from public.links l
  left join public.link_embeddings e on e.link_id = l.id
  where e.link_id is null or e.model <> p_model
  order by l.created_at desc
  limit least(greatest(p_limit, 1), 100);
$$;


-- links_needing_keywords: links saved before this feature (or whose keywords
-- failed). The server works through them a batch at a time.
-- Notes are left out on purpose: they're private and not needed for keywords.
create or replace function public.links_needing_keywords(p_limit integer default 10)
returns table (id uuid, title text, description text, domain text, site_name text, content_type text, remaining bigint)
language sql
stable
as $$
  select l.id, l.title, l.description, l.domain, l.site_name, l.content_type::text, count(*) over () as remaining
  from public.links l
  where l.ai_keywords is null
  order by l.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;

-- Like every function here: SECURITY INVOKER (the default), so Row Level
-- Security still limits results to the logged-in user's own links.
revoke execute on function public.links_needing_embeddings(text, integer) from public, anon;
revoke execute on function public.links_needing_keywords(integer) from public, anon;
grant execute on function public.links_needing_embeddings(text, integer) to authenticated;
grant execute on function public.links_needing_keywords(integer) to authenticated;
