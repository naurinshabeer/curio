-- =====================================================================
-- Curio: AI part 2, collection "centroids" for smarter suggestions
-- Run in Supabase: SQL Editor -> New query -> paste this whole file -> Run
-- (after 0001, 0002 and 0003)
--
-- A collection's centroid is the AVERAGE of the embeddings of its links:
-- a single point that sums up what you actually put in it. When a collection
-- has 5+ links, Curio compares new links with this point, so suggestions
-- follow how YOU use your collections, not just their names.
-- =====================================================================

create or replace function public.collection_centroids()
returns table (collection_id uuid, centroid extensions.vector(384), link_count bigint)
language sql
stable
set search_path = public, extensions
as $$
  select l.collection_id, avg(e.embedding) as centroid, count(*) as link_count   -- pgvector can average vectors
  from public.links l
  join public.link_embeddings e on e.link_id = l.id
  where l.collection_id is not null and not l.is_archived
  group by l.collection_id;
$$;

revoke execute on function public.collection_centroids() from public, anon;
grant execute on function public.collection_centroids() to authenticated;
