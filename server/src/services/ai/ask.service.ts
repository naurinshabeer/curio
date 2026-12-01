import type { SupabaseClient } from "@supabase/supabase-js";
import { toLinkDto, type LinkRow } from "../../types/models.js";
import { fromDbError } from "../../utils/dbError.js";
import { answerFromSources, keywordTerms, MAX_SOURCES, type AskResult, type Retrieved } from "./ask.js";
import { embedQuerySafely } from "./embeddings.service.js";
import type { LlmClient } from "./llm.js";

// The prompt, citation handling and answer logic live in ask.ts (no database, easy to test).
// This file does step 1, retrieval, which needs the database and the embedding model.

/**
 * Step 1: retrieval. Two searches, merged:
 *   - meaning: the closest embeddings (finds "pasta recipes" for "what can I cook?")
 *   - keywords: full-text search (finds exact names the embedding might blur)
 * Meaning results come first; keyword hits fill the remaining places.
 */
export async function retrieve(db: SupabaseClient, question: string): Promise<Retrieved[]> {
  const embedding = await embedQuerySafely(question);

  const keywordSearch = (term: string) =>
    db.rpc("search_links", {
      p_query: term,
      p_collection: null,
      p_unsorted: false,
      p_content_type: null,
      p_favourites: false,
      p_archived: false,
      p_sort: "relevance",
      p_limit: 3,
      p_offset: 0,
    });

  const [meaning, collections, ...keywordResults] = await Promise.all([
    embedding
      ? db.rpc("match_links", { p_embedding: embedding, p_limit: MAX_SOURCES })
      : Promise.resolve({ data: [], error: null }),
    db.from("collections").select("id, name"),
    ...keywordTerms(question).map(keywordSearch),
  ]);

  // PGRST202 = migration 0005 hasn't been run: carry on with keyword results alone
  if (meaning.error && meaning.error.code !== "PGRST202") throw fromDbError(meaning.error);
  if (meaning.error) console.warn("[ai] match_links is missing: run supabase/migrations/0005_ask_your_library.sql");
  for (const k of keywordResults) if (k.error) throw fromDbError(k.error);
  if (collections.error) throw fromDbError(collections.error);

  const names = new Map((collections.data ?? []).map((c: { id: string; name: string }) => [c.id, c.name]));
  const seen = new Set<string>();
  const merged: Retrieved[] = [];
  const add = (row: LinkRow) => {
    if (seen.has(row.id) || merged.length >= MAX_SOURCES) return;
    seen.add(row.id);
    const link = toLinkDto(row);
    merged.push({ link, collectionName: link.collectionId ? (names.get(link.collectionId) ?? null) : null });
  };

  // The closest few by meaning always count; weaker ones only if they're reasonably close
  const meaningRows = ((meaning.error ? [] : meaning.data) ?? []) as { link: LinkRow; similarity: number }[];
  meaningRows.forEach((r, i) => {
    if (i < 3 || r.similarity >= 0.5) add(r.link);
  });
  for (const k of keywordResults) for (const r of (k.data ?? []) as { link: LinkRow }[]) add(r.link);
  return merged;
}

export async function askLibrary(db: SupabaseClient, question: string, llm: LlmClient): Promise<AskResult> {
  return answerFromSources(question, await retrieve(db, question), llm);
}
