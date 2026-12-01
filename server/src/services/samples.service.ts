import type { SupabaseClient } from "@supabase/supabase-js";
import { sampleCollections, sampleLinks } from "../data/sampleLibrary.js";
import type { CollectionRow } from "../types/models.js";
import { fromDbError } from "../utils/dbError.js";
import { HttpError } from "../utils/httpError.js";

/**
 * Fills an empty library with example collections and links.
 * Refuses if the user already has anything, so it can't create duplicates.
 */
export async function addSampleLibrary(db: SupabaseClient, userId: string): Promise<void> {
  const [links, collections] = await Promise.all([
    db.from("links").select("id", { count: "exact", head: true }),
    db.from("collections").select("id", { count: "exact", head: true }),
  ]);
  if (links.error) throw fromDbError(links.error);
  if (collections.error) throw fromDbError(collections.error);
  if ((links.count ?? 0) > 0 || (collections.count ?? 0) > 0) {
    throw HttpError.conflict("Examples can only be added to an empty library.", "library_not_empty");
  }

  // 1. Create the collections and remember their new ids by key
  const { data: created, error: collectionError } = await db
    .from("collections")
    .insert(
      sampleCollections.map((c, position) => ({
        user_id: userId, // RLS requires this to equal the logged-in user
        name: c.name,
        description: c.description,
        color: c.color,
        position,
      })),
    )
    .select("*");
  if (collectionError) throw fromDbError(collectionError);

  const idByName = new Map((created as CollectionRow[]).map((c) => [c.name, c.id]));
  const idByKey = new Map(sampleCollections.map((c) => [c.key, idByName.get(c.name)]));

  // 2. Create the links, back-dated so the library looks lived-in
  const now = Date.now();
  const { error: linkError } = await db.from("links").insert(
    sampleLinks.map((l) => ({
      user_id: userId,
      collection_id: l.collection ? (idByKey.get(l.collection) ?? null) : null,
      category_source: l.collection ? "manual" : null,
      url: l.url,
      title: l.title,
      description: l.description ?? null,
      domain: l.domain,
      site_name: l.siteName ?? null,
      content_type: l.contentType,
      thumbnail_url: l.thumbnailUrl ?? null,
      notes: l.notes ?? null,
      is_favourite: l.isFavourite ?? false,
      created_at: new Date(now - l.savedDaysAgo * 86_400_000).toISOString(),
    })),
  );
  if (linkError) throw fromDbError(linkError);
}
