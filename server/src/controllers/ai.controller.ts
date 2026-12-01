import type { RequestHandler } from "express";
import { getAuth } from "../middleware/requireAuth.js";
import { backfillEmbeddings, embeddingStatus } from "../services/ai/embeddings.service.js";
import { llm } from "../services/ai/llmProvider.js";

/**
 * GET /api/ai/status  ->  { enabled, model, remaining, llm }
 * Which AI features are on, and how many links still need an embedding.
 */
export const status: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  res.json({ ...(await embeddingStatus(db)), llm: llm ? { model: llm.model } : null });
};

/** POST /api/ai/backfill  ->  { processed, remaining }: embed the next small batch of older links */
export const backfill: RequestHandler = async (req, res) => {
  const { db, userId } = getAuth(req);
  res.json(await backfillEmbeddings(db, userId));
};
