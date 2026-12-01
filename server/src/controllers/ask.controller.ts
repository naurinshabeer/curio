import type { RequestHandler } from "express";
import { getAuth } from "../middleware/requireAuth.js";
import { AskBody } from "../schemas/ask.schema.js";
import { askLibrary } from "../services/ai/ask.service.js";
import { LlmError } from "../services/ai/llm.js";
import { llm } from "../services/ai/llmProvider.js";
import { HttpError } from "../utils/httpError.js";

/**
 * POST /api/ask  { question }  ->  { answer, sources: [{ n, link }], cited }
 * Answers a question from your saved links, citing them as [1], [2], ...
 */
export const ask: RequestHandler = async (req, res) => {
  if (!llm) {
    throw new HttpError(503, "llm_not_configured", "Ask needs a language model. Add LLM_API_KEY to server/.env and restart.");
  }
  const { question } = AskBody.parse(req.body);
  const { db } = getAuth(req);
  try {
    res.json(await askLibrary(db, question, llm));
  } catch (err) {
    if (err instanceof LlmError) {
      console.warn("[ai] ask failed:", err.message);
      const busy = err.status === 429;
      throw new HttpError(
        busy ? 429 : 502,
        busy ? "llm_busy" : "llm_failed",
        busy
          ? "The AI provider's free limit was reached. Wait a minute and ask again."
          : "The AI provider didn't answer. Check LLM_* in server/.env, or try again.",
      );
    }
    throw err;
  }
};
