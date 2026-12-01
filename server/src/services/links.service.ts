import type { SupabaseClient } from "@supabase/supabase-js";
import { toLinkDto, type ContentType, type LinkDto, type LinkRow } from "../types/models.js";
import type { LinkListQuery, LinkUpdate } from "../schemas/links.schema.js";
import { fromDbError } from "../utils/dbError.js";
import { keywordsEnabled } from "./ai/keywords.service.js";
import { HttpError } from "../utils/httpError.js";

export interface LinkPage {
  links: LinkDto[];
  total: number; // how many match altogether
  nextOffset: number | null; // where the next page starts, or null if this was the last page
}

/**
 * The library feed: search, filters, sorting and paging, all done by the
 * search_links() function in Postgres (see supabase/migrations/0002).
 */
export async function listLinks(db: SupabaseClient, query: LinkListQuery, queryEmbedding: string | null = null): Promise<LinkPage> {
  const params = {
    p_query: query.q?.trim() || null,
    p_collection: query.collection && query.collection !== "unsorted" ? query.collection : null,
    p_unsorted: query.collection === "unsorted",
    p_content_type: query.type ?? null,
    p_favourites: query.favourites,
    p_archived: query.archived,
    p_sort: query.sort,
    p_limit: query.limit,
    p_offset: query.offset,
  };
  // How strict to be about "similar in meaning" results. With AI keywords on, keyword search
  // already catches most related links, so meaning-only results must be clearly relevant.
  // Measured on a 40-link test library: same share of right links found, far fewer wrong ones.
  const meaningRule = keywordsEnabled ? { p_min_similarity: 0.6, p_min_zscore: 2.0 } : {};
  let { data, error } = await db.rpc("search_links", { ...params, p_embedding: queryEmbedding, ...meaningRule }); // null = keyword search only

  // PGRST202 = "no function with these parameters": migration 0003 hasn't been run yet.
  // Keep working with keyword search instead of breaking the library.
  if (error?.code === "PGRST202") {
    console.warn("[ai] search_links has no p_embedding: run supabase/migrations/0003_semantic_search.sql");
    ({ data, error } = await db.rpc("search_links", params));
  }
  if (error) throw fromDbError(error);

  const rows = (data ?? []) as { link: LinkRow; total_count: number; matched_by: "keyword" | "meaning" | null }[];
  const total = rows.length > 0 ? Number(rows[0].total_count) : 0;
  const end = query.offset + rows.length;
  return {
    links: rows.map((r) => ({ ...toLinkDto(r.link), ...(r.matched_by ? { matchedBy: r.matched_by } : {}) })),
    total,
    nextOffset: end < total ? end : null,
  };
}

/** A random link, preferably one you haven't opened in a while. */
export async function pickSurprise(db: SupabaseClient, excludeId: string | null): Promise<LinkDto | null> {
  const { data, error } = await db.rpc("pick_surprise", { p_exclude: excludeId });
  if (error) throw fromDbError(error);
  const row = (data as LinkRow[] | null)?.[0];
  return row ? toLinkDto(row) : null;
}

/**
 * Applies a partial update. The API uses camelCase; the database uses snake_case,
 * so we translate field by field (and only the fields that were sent).
 */
export async function updateLink(db: SupabaseClient, id: string, patch: LinkUpdate): Promise<LinkDto> {
  const changes: Partial<LinkRow> = {};
  if (patch.title !== undefined) changes.title = patch.title;
  if (patch.description !== undefined) changes.description = patch.description;
  if (patch.notes !== undefined) changes.notes = patch.notes;
  if (patch.contentType !== undefined) changes.content_type = patch.contentType;
  if (patch.isFavourite !== undefined) changes.is_favourite = patch.isFavourite;
  if (patch.isArchived !== undefined) changes.is_archived = patch.isArchived;
  if (patch.collectionId !== undefined) {
    changes.collection_id = patch.collectionId;
    changes.category_source = patch.collectionId ? "manual" : null; // the user chose it
  }

  const { data, error } = await db.from("links").update(changes).eq("id", id).select("*").single();
  if (error) throw fromDbError(error, "That link doesn't exist.");
  return toLinkDto(data as LinkRow);
}

/** Permanently removes a link. */
export async function deleteLink(db: SupabaseClient, id: string): Promise<void> {
  const { data, error } = await db.from("links").delete().eq("id", id).select("id");
  if (error) throw fromDbError(error);
  if (!data?.length) throw HttpError.notFound("That link doesn't exist.");
}

/** Records that the user visited the original page (used by Surprise me). */
export async function markLinkOpened(db: SupabaseClient, id: string): Promise<LinkDto> {
  const { data, error } = await db
    .from("links")
    .update({ last_opened_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw fromDbError(error, "That link doesn't exist.");
  return toLinkDto(data as LinkRow);
}

export interface NewLink {
  url: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  thumbnailWidth: number | null;
  thumbnailHeight: number | null;
  domain: string;
  siteName: string | null;
  contentType: ContentType;
  collectionId: string | null;
  categorySource?: "auto" | "manual";
  notes: string | null;
}

/** Inserts a link owned by `userId`. RLS double-checks that userId is really you. */
export async function createLink(db: SupabaseClient, userId: string, link: NewLink): Promise<LinkDto> {
  const { data, error } = await db
    .from("links")
    .insert({
      user_id: userId,
      url: link.url,
      title: link.title,
      description: link.description,
      thumbnail_url: link.thumbnailUrl,
      thumbnail_width: link.thumbnailWidth,
      thumbnail_height: link.thumbnailHeight,
      domain: link.domain,
      site_name: link.siteName,
      content_type: link.contentType,
      collection_id: link.collectionId,
      category_source: link.collectionId ? (link.categorySource ?? "manual") : null,
      notes: link.notes,
    })
    .select("*")
    .single();

  if (error) throw fromDbError(error);
  return toLinkDto(data as LinkRow);
}

/** Links closest in meaning to this one (Postgres: related_links, migration 0003). */
export async function relatedLinks(db: SupabaseClient, id: string, limit = 4): Promise<LinkDto[]> {
  // With AI keywords in the embeddings, links on the same topic score higher, so a stricter
  // cut-off keeps quality: on a 40-link test library, off-topic suggestions fell from 31 of 77 to 4 of 36.
  const { data, error } = await db.rpc("related_links", { p_link_id: id, p_limit: limit, ...(keywordsEnabled ? { p_min_similarity: 0.62 } : {}) });
  if (error) throw fromDbError(error);
  return ((data ?? []) as { link: LinkRow }[]).map((r) => toLinkDto(r.link));
}
