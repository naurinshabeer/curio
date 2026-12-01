import { z } from "zod";

/**
 * All configuration comes from environment variables, validated once at
 * startup. If something is missing or malformed the server refuses to boot
 * with a clear message, instead of failing mysteriously on the first request.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),

  // Supabase. The publishable key is public by design (it also ships in the
  // frontend); Row Level Security is what protects the data. We deliberately
  // never use the secret / service-role key anywhere in Curio.
  SUPABASE_URL: z.url({ error: "SUPABASE_URL must look like https://xxxx.supabase.co" }),
  // AI: semantic search with a small embedding model that runs inside this server.
  // "off" turns it off (Curio falls back to keyword search).
  AI_EMBEDDINGS: z.enum(["on", "off"]).default("on"),
  // Optional: a folder that already contains the model, so nothing is downloaded (used by tests)
  EMBEDDING_MODEL_PATH: z.string().optional(),
  // Where the model is cached after its first download (~34 MB). Vercel only allows writing to /tmp.
  EMBEDDING_CACHE_DIR: z.string().default(process.env.VERCEL ? "/tmp/curio-models" : ".cache/models"),

  // AI: an optional language model (LLM) for hard categorisation cases and "Ask your library".
  // Any OpenAI-compatible provider works. Leave LLM_API_KEY empty to switch these features off.
  LLM_API_KEY: z.string().optional(),
  LLM_BASE_URL: z.url().default("https://api.groq.com/openai/v1"),
  LLM_MODEL: z.string().default("openai/gpt-oss-120b"),
  // "Thinking" models (Gemini 3, gpt-oss) reason before answering, and that uses up the
  // reply's token budget. "low" keeps answers quick. Leave empty for providers that don't support it.
  LLM_REASONING_EFFORT: z
    .enum(["none", "minimal", "low", "medium", "high"])
    .optional()
    .or(z.literal("").transform(() => undefined)),

  SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: "SUPABASE_PUBLISHABLE_KEY is missing. Copy it from Supabase: Project Settings > API Keys." })
    .min(20, "SUPABASE_PUBLISHABLE_KEY looks too short. Copy the whole key."),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("\nInvalid environment configuration in server/.env:\n");
  console.error(z.prettifyError(parsed.error));
  console.error("\nSee server/.env.example for what each value should be.\n");
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
