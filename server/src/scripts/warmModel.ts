/**
 * Downloads the embedding model during the deploy's build step, so the first
 * search after the server wakes up doesn't wait for a 34 MB download.
 *
 *   npm run warm-model -w server
 *
 * Deliberately doesn't import config/env.ts: the build doesn't need the Supabase keys.
 */
import { LocalEmbedder } from "../services/ai/embedder.js";

const embedder = new LocalEmbedder({
  modelPath: process.env.EMBEDDING_MODEL_PATH || undefined,
  cacheDir: process.env.EMBEDDING_CACHE_DIR || ".cache/models",
});
const vector = await embedder.embedQuery("warm up");
console.log(`[ai] model ${embedder.model} is downloaded and works (${vector.length} dimensions)`);
