import type { RequestHandler } from "express";
import { getAuth } from "../middleware/requireAuth.js";
import { backfillEmbeddings, embeddingStatus } from "../services/ai/embeddings.service.js";
import { backfillKeywords, keywordsRemaining } from "../services/ai/keywords.service.js";
import { llm } from "../services/ai/llmProvider.js";

/**
 * GET /api/ai/status  ->  { enabled, model, remaining, llm }
 * Which AI features are on, and how many links still need catching up
 * (an embedding, and/or AI search keywords).
 */
export const status: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const embeddings = await embeddingStatus(db);
  const keywords = await keywordsRemaining(db);
  res.json({
    ...embeddings,
    enabled: embeddings.enabled || keywords > 0,
    remaining: embeddings.remaining + keywords,
    llm: llm ? { model: llm.model } : null,
  });
};

/**
 * POST /api/ai/backfill  ->  { processed, remaining }
 * One small batch of catching up: embeddings first (local, fast), then keywords (LLM).
 */
export const backfill: RequestHandler = async (req, res) => {
  const { db, userId } = getAuth(req);
  const embeddings = (await embeddingStatus(db)).remaining > 0 ? await backfillEmbeddings(db, userId) : { processed: 0, remaining: 0 };
  if (embeddings.processed > 0) {
    res.json({ processed: embeddings.processed, remaining: embeddings.remaining + (await keywordsRemaining(db)) });
    return;
  }
  res.json(await backfillKeywords(db, userId));
};
