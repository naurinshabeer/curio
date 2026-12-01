import type { SupabaseClient } from "@supabase/supabase-js";
import type { CollectionUpdate, NewCollection } from "../schemas/collections.schema.js";
import { toCollectionDto, type CollectionDto, type CollectionRow } from "../types/models.js";
import { fromDbError } from "../utils/dbError.js";
import { HttpError } from "../utils/httpError.js";

/**
 * Services hold the real logic and talk to the database.
 * They receive a user-scoped client, so RLS already limits them to that user's rows.
 */
export async function listCollections(db: SupabaseClient): Promise<CollectionDto[]> {
  // Two independent queries, run at the same time: the collections, and their link counts + images
  const [collections, summaries] = await Promise.all([
    db.from("collections").select("*").order("position", { ascending: true }).order("created_at", { ascending: true }),
    db.rpc("collection_summaries"),
  ]);
  if (collections.error) throw fromDbError(collections.error);
  if (summaries.error) throw fromDbError(summaries.error);

  const byId = new Map(
    (summaries.data as { collection_id: string; link_count: number; preview_images: string[] }[]).map((s) => [s.collection_id, s]),
  );
  return (collections.data as CollectionRow[]).map((row) => ({
    ...toCollectionDto(row),
    linkCount: Number(byId.get(row.id)?.link_count ?? 0),
    previewImages: byId.get(row.id)?.preview_images ?? [],
  }));
}

export async function createCollection(db: SupabaseClient, userId: string, input: NewCollection): Promise<CollectionDto> {
  // New collections go at the end of the list
  const { data: last } = await db
    .from("collections")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await db
    .from("collections")
    .insert({
      user_id: userId,
      name: input.name,
      description: input.description ?? null,
      color: input.color,
      keywords: input.keywords,
      position: (last?.position ?? -1) + 1,
    })
    .select("*")
    .single();

  if (error) throw duplicateNameOr(error, input.name);
  return toCollectionDto(data as CollectionRow);
}

export async function updateCollection(db: SupabaseClient, id: string, input: CollectionUpdate): Promise<CollectionDto> {
  const changes: Partial<CollectionRow> = {};
  if (input.name !== undefined) changes.name = input.name;
  if (input.description !== undefined) changes.description = input.description;
  if (input.color !== undefined) changes.color = input.color;
  if (input.keywords !== undefined) changes.keywords = input.keywords;

  const { data, error } = await db.from("collections").update(changes).eq("id", id).select("*").single();
  if (error) throw duplicateNameOr(error, input.name ?? "", "That collection doesn't exist.");
  return toCollectionDto(data as CollectionRow);
}

/**
 * Deleting a collection never deletes links: the database's
 * "ON DELETE SET NULL (collection_id)" rule moves them to Unsorted.
 */
export async function deleteCollection(db: SupabaseClient, id: string): Promise<void> {
  const { data, error } = await db.from("collections").delete().eq("id", id).select("id");
  if (error) throw fromDbError(error);
  if (!data?.length) throw HttpError.notFound("That collection doesn't exist.");
}

function duplicateNameOr(error: Parameters<typeof fromDbError>[0], name: string, notFound?: string) {
  if (error.code === "23505") return HttpError.conflict(`You already have a collection called “${name}”.`, "duplicate_name");
  return fromDbError(error, notFound);
}
