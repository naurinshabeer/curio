import type { SupabaseClient } from "@supabase/supabase-js";
import type { CollectionRow } from "../../types/models.js";
import { fromDbError } from "../../utils/dbError.js";
import { aiEnabled, embedder } from "../ai/embeddings.service.js";
import { llm } from "../ai/llmProvider.js";
import { CascadeClassifier } from "./cascadeClassifier.js";
import { LlmClassifier } from "./llmClassifier.js";
import { RuleClassifier } from "./ruleClassifier.js";
import { SimilarityClassifier } from "./similarityClassifier.js";
import type { CategoriseInput, Classifier, CollectionForClassifier, Suggestion } from "./types.js";

/**
 * The one place that decides HOW Curio suggests collections:
 *
 *   rules (instant)  ->  similarity of meaning (local AI)  ->  LLM (optional, only for hard cases)
 *
 * Steps that aren't available are skipped: no embeddings -> no similarity step;
 * no LLM_API_KEY -> no LLM step. Curio always works with just the rules.
 */
const classifier: Classifier = new CascadeClassifier(
  new RuleClassifier(),
  aiEnabled ? new SimilarityClassifier(embedder) : null,
  llm ? new LlmClassifier(llm) : null,
);

/** Suggest one of THIS user's collections for a link (RLS means we only ever see theirs). */
export async function suggestCollection(db: SupabaseClient, input: CategoriseInput): Promise<Suggestion | null> {
  const collections = await loadCollections(db);
  if (collections.length === 0) return null;
  return classifier.suggest({ ...input, history: await domainHistory(db, input.domain) }, collections);
}

async function loadCollections(db: SupabaseClient): Promise<CollectionForClassifier[]> {
  const [collections, centroids] = await Promise.all([
    db.from("collections").select("id, name, description, keywords"),
    aiEnabled ? db.rpc("collection_centroids") : Promise.resolve({ data: [], error: null }),
  ]);
  if (collections.error) throw fromDbError(collections.error);

  // Centroids are a bonus: if migration 0004 isn't run yet, carry on without them
  const byId = new Map<string, { centroid: number[]; linkCount: number }>();
  for (const row of (centroids.error ? [] : (centroids.data ?? [])) as { collection_id: string; centroid: string; link_count: number }[]) {
    byId.set(row.collection_id, { centroid: JSON.parse(row.centroid) as number[], linkCount: Number(row.link_count) });
  }

  return (collections.data as Pick<CollectionRow, "id" | "name" | "description" | "keywords">[]).map((c) => ({
    ...c,
    keywords: c.keywords ?? [],
    centroid: byId.get(c.id)?.centroid ?? null,
    linkCount: byId.get(c.id)?.linkCount ?? 0,
  }));
}

/**
 * Where have you filed links from this site before?
 * Returns e.g. { "<Food's id>": 3 } if you put three seriouseats.com links in Food.
 * This is how suggestions get better the more you use Curio.
 */
async function domainHistory(db: SupabaseClient, domain: string): Promise<Record<string, number>> {
  if (!domain) return {};
  const { data, error } = await db
    .from("links")
    .select("collection_id")
    .eq("domain", domain)
    .not("collection_id", "is", null)
    .limit(200);
  if (error || !data) return {}; // history is a bonus; never fail the suggestion over it

  const counts: Record<string, number> = {};
  for (const row of data as { collection_id: string }[]) {
    counts[row.collection_id] = (counts[row.collection_id] ?? 0) + 1;
  }
  return counts;
}

export type { CategoriseInput, Suggestion } from "./types.js";
