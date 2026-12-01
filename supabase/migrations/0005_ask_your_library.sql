-- =====================================================================
-- Curio: AI part 3, "Ask your library"
-- Run in Supabase: SQL Editor -> New query -> paste this whole file -> Run
-- (after 0001-0004)
--
-- To answer a question from your links, the server first needs the links
-- most likely to contain the answer. match_links() returns the N links whose
-- embeddings are closest to the question's embedding, best first, with no
-- cut-off: the language model decides which ones actually help.
-- =====================================================================

create or replace function public.match_links(
  p_embedding extensions.vector(384),
  p_limit     integer default 8
)
returns table (link public.links, similarity real)
language sql
stable
set search_path = public, extensions
as $$
  select l as link, (1 - (e.embedding <=> p_embedding))::real as similarity
  from public.link_embeddings e
  join public.links l on l.id = e.link_id
  where not l.is_archived
  order by e.embedding <=> p_embedding   -- nearest first (this ordering can use the HNSW index)
  limit least(greatest(p_limit, 1), 20);
$$;

revoke execute on function public.match_links(extensions.vector, integer) from public, anon;
grant execute on function public.match_links(extensions.vector, integer) to authenticated;
