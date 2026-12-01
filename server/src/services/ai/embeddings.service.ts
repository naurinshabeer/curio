import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "../../config/env.js";
import { DisabledEmbedder, LocalEmbedder, linkEmbeddingText, toPgVector, type Embedder } from "./embedder.js";

/**
 * Everything the rest of the server needs from embeddings:
 * keep each link's vector up to date, embed search queries, and catch up on old links.
 * Embeddings are an enhancement: every function here fails softly, so a problem
 * with the model never stops you saving or searching (search falls back to keywords).
 */

export const embedder: Embedder =
  env.AI_EMBEDDINGS === "on"
    ? new LocalEmbedder({ modelPath: env.EMBEDDING_MODEL_PATH, cacheDir: env.EMBEDDING_CACHE_DIR })
    : new DisabledEmbedder();

export const aiEnabled = env.AI_EMBEDDINGS === "on";

interface EmbeddableLink {
  id: string;
  title: string;
  description?: string | null;
  notes?: string | null;
  siteName?: string | null;
  domain?: string | null;
  aiKeywords?: string | null;
}

/** Compute and store vectors for these links (insert, or replace an older one). */
export async function storeEmbeddings(db: SupabaseClient, userId: string, links: EmbeddableLink[]): Promise<void> {
  if (links.length === 0) return;
  const vectors = await embedder.embedDocuments(links.map(linkEmbeddingText));
  const { error } = await db.from("link_embeddings").upsert(
    links.map((link, i) => ({
      link_id: link.id,
      user_id: userId,
      embedding: toPgVector(vectors[i]),
      model: embedder.model,
      updated_at: new Date().toISOString(),
    })),
    { onConflict: "link_id" },
  );
  if (error) throw error;
}

/** After saving or editing a link. Never throws: the link is saved either way. */
export async function embedLinkSafely(db: SupabaseClient, userId: string, link: EmbeddableLink): Promise<void> {
  if (!aiEnabled) return;
  try {
    await storeEmbeddings(db, userId, [link]);
  } catch (err) {
    console.warn(`[ai] couldn't embed link ${link.id}; the backfill will retry later.`, err);
  }
}

// Recently typed searches, so paging through results doesn't re-run the model.
// A Map keeps insertion order, which makes it an easy small "least recently added" cache.
const queryCache = new Map<string, number[]>();

/** The embedding for a search query, or null if AI is off or the model isn't available. */
export async function embedQuerySafely(query: string): Promise<string | null> {
  if (!aiEnabled) return null;
  const key = query.trim().toLowerCase();
  try {
    let vector = queryCache.get(key);
    if (!vector) {
      vector = await embedder.embedQuery(key);
      queryCache.set(key, vector);
      if (queryCache.size > 200) queryCache.delete(queryCache.keys().next().value!);
    }
    return toPgVector(vector);
  } catch (err) {
    console.warn("[ai] query embedding failed; using keyword search only.", err);
    return null;
  }
}

/**
 * Catch up: embed links that were saved before AI existed (or by an older model).
 * Done in small batches so each request stays quick; the app calls it until remaining = 0.
 */
export async function backfillEmbeddings(db: SupabaseClient, userId: string, batchSize = 24) {
  const { data, error } = await db.rpc("links_needing_embeddings", { p_model: embedder.model, p_limit: batchSize });
  if (error) throw error;
  const rows = (data ?? []) as { id: string; title: string; description: string | null; notes: string | null; domain: string; site_name: string | null; ai_keywords?: string | null; remaining: number }[];
  if (rows.length === 0) return { processed: 0, remaining: 0 };

  await storeEmbeddings(
    db,
    userId,
    rows.map((r) => ({ id: r.id, title: r.title, description: r.description, notes: r.notes, domain: r.domain, siteName: r.site_name, aiKeywords: r.ai_keywords })),
  );
  return { processed: rows.length, remaining: Math.max(0, Number(rows[0].remaining) - rows.length) };
}

/** How many links still need an embedding. */
export async function embeddingStatus(db: SupabaseClient) {
  if (!aiEnabled) return { enabled: false, model: embedder.model, remaining: 0 };
  const { data, error } = await db.rpc("links_needing_embeddings", { p_model: embedder.model, p_limit: 1 });
  if (error) throw error;
  const row = (data as { remaining: number }[] | null)?.[0];
  return { enabled: true, model: embedder.model, remaining: row ? Number(row.remaining) : 0 };
}
