import { env } from "../../config/env.js";
import { OpenAICompatibleClient, type LlmClient } from "./llm.js";

/** The configured language model, or null if LLM_API_KEY isn't set (LLM features switch off). */
export const llm: LlmClient | null = env.LLM_API_KEY?.trim()
  ? new OpenAICompatibleClient({
      baseUrl: env.LLM_BASE_URL,
      apiKey: env.LLM_API_KEY.trim(),
      model: env.LLM_MODEL,
      reasoningEffort: env.LLM_REASONING_EFFORT,
      timeoutMs: 30_000, // answers to questions can take a while on free tiers
    })
  : null;
