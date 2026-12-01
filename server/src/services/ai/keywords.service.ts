import type { SupabaseClient } from "@supabase/supabase-js";
import { aiEnabled, storeEmbeddings } from "./embeddings.service.js";
import { buildKeywordMessages, KEYWORD_BATCH, parseKeywordReply, type KeywordInput } from "./keywords.js";
import { LlmError } from "./llm.js";
import { llm } from "./llmProvider.js";

/**
 * Generates AI search keywords (see keywords.ts) and keeps them in the database.
 * Everything here is optional: with no LLM_API_KEY, nothing happens and search
 * works as before.
 */

export const keywordsEnabled = llm !== null;

interface LinkForKeywords extends KeywordInput {
  id: string;
}

/**
 * Ask the model for keywords for these links, save them, and re-embed the links
 * so their meaning-vectors include the keywords too. Returns how many were done.
 */
async function addKeywords(db: SupabaseClient, userId: string, links: LinkForKeywords[]): Promise<number> {
  if (!llm || links.length === 0) return 0;
  const reply = await llm.chatJson(buildKeywordMessages(links), { maxTokens: 4096 });
  const keywords = parseKeywordReply(reply, links.length);
  if (keywords.every((k) => k === null)) throw new LlmError("The model returned no usable keywords.");

  for (const [i, link] of links.entries()) {
    // '' means "done, nothing to add", so a link the model skipped isn't retried forever
    const { error } = await db.from("links").update({ ai_keywords: keywords[i] ?? "" }).eq("id", link.id);
    if (error) throw error;
  }

  if (aiEnabled) {
    // Re-read the links in full (including your notes) so the new embedding covers everything
    const { data, error: readError } = await db
      .from("links")
      .select("id, title, description, notes, domain, site_name, ai_keywords")
      .in("id", links.map((l) => l.id));
    if (readError) throw readError;
    await storeEmbeddings(
      db,
      userId,
      (data ?? []).map((r) => ({ id: r.id, title: r.title, description: r.description, notes: r.notes, domain: r.domain, siteName: r.site_name, aiKeywords: r.ai_keywords })),
    );
  }
  return links.length;
}

/**
 * After a link is saved or its text edited: generate its keywords without making
 * the person wait. If it fails, the link keeps ai_keywords = null and the
 * background catch-up retries later.
 */
export function addKeywordsInBackground(db: SupabaseClient, userId: string, link: LinkForKeywords): void {
  if (!llm) return;
  addKeywords(db, userId, [link]).catch((err) => {
    console.warn(`[ai] keywords for link ${link.id} failed; the catch-up will retry.`, err instanceof Error ? err.message : err);
  });
}

/** Text changed: forget the old keywords so they're regenerated for the new text. */
export async function resetKeywords(db: SupabaseClient, linkId: string): Promise<void> {
  if (!llm) return;
  await db.from("links").update({ ai_keywords: null }).eq("id", linkId);
}

interface KeywordRow {
  id: string;
  title: string;
  description: string | null;
  domain: string;
  site_name: string | null;
  content_type: string;
  remaining: number;
}

/** How many links still need keywords (0 if the feature is off or migration 0006 isn't run). */
export async function keywordsRemaining(db: SupabaseClient): Promise<number> {
  if (!llm) return 0;
  const { data, error } = await db.rpc("links_needing_keywords", { p_limit: 1 });
  if (error) return 0; // e.g. migration 0006 not run yet: the feature just stays off
  const row = (data as KeywordRow[] | null)?.[0];
  return row ? Number(row.remaining) : 0;
}

/**
 * Catch up on older links, one batch per call. The app calls this until remaining = 0.
 * If the provider says "slow down" (free-tier limit), we stop for now: processed = 0
 * ends the app's loop, and the rest happens next time the app opens.
 */
export async function backfillKeywords(db: SupabaseClient, userId: string): Promise<{ processed: number; remaining: number }> {
  if (!llm) return { processed: 0, remaining: 0 };
  const { data, error } = await db.rpc("links_needing_keywords", { p_limit: KEYWORD_BATCH });
  if (error) return { processed: 0, remaining: 0 };
  const rows = (data ?? []) as KeywordRow[];
  if (rows.length === 0) return { processed: 0, remaining: 0 };
  const total = Number(rows[0].remaining);

  try {
    const processed = await addKeywords(
      db,
      userId,
      rows.map((r) => ({ id: r.id, title: r.title, description: r.description, domain: r.domain, siteName: r.site_name, contentType: r.content_type })),
    );
    return { processed, remaining: Math.max(0, total - processed) };
  } catch (err) {
    console.warn("[ai] keyword catch-up paused:", err instanceof Error ? err.message : err);
    return { processed: 0, remaining: total };
  }
}
