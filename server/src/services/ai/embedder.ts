/**
 * Embeddings: turning text into a list of numbers that captures its meaning.
 *
 * Texts about similar things get similar numbers, so "How to sleep better" ends
 * up near "Insomnia tips from doctors" even though they share no words.
 * Postgres (pgvector) then finds the closest ones. See migration 0003.
 *
 * Like the Classifier in Phase 4, this is an interface with one implementation.
 * The model runs inside our own server (free, no API key, nothing leaves the
 * server). Swapping in a hosted embedding API later means writing another class.
 */
export interface Embedder {
  /** Stored next to each vector, so we know to re-compute if the model changes */
  readonly model: string;
  readonly dimensions: number;
  /** For saved links */
  embedDocuments(texts: string[]): Promise<number[][]>;
  /** For what someone types in the search box */
  embedQuery(text: string): Promise<number[]>;
}

export interface LocalEmbedderOptions {
  /** Folder that already holds the model files (skips downloading). Used by tests. */
  modelPath?: string;
  /** Where to keep the downloaded model between runs */
  cacheDir?: string;
  /** "q8" = compressed (34 MB, what we ship); "fp32" = full size (133 MB) */
  dtype?: "q8" | "fp32";
}

/**
 * bge-small-en-v1.5: a small, well-regarded English embedding model.
 * We compared it with all-MiniLM-L6-v2 on real Curio titles: bge ranked the right
 * link first for every test query; MiniLM missed tech words ("frontend" vs "React").
 */
const MODEL_ID = "Xenova/bge-small-en-v1.5";

// bge models are trained to match short QUESTIONS to longer PASSAGES. Prefixing
// queries (not documents) with this instruction makes search noticeably better.
const QUERY_INSTRUCTION = "Represent this sentence for searching relevant passages: ";

type Pipeline = (texts: string[], options: { pooling: "cls"; normalize: boolean }) => Promise<{ tolist(): unknown }>;

export class LocalEmbedder implements Embedder {
  readonly model: string;
  readonly dimensions = 384;
  private loading: Promise<Pipeline> | null = null;

  constructor(private readonly options: LocalEmbedderOptions = {}) {
    this.model = `bge-small-en-v1.5-${options.dtype ?? "q8"}`;
  }

  /**
   * Load the model the first time it's needed, then reuse it.
   * Storing the *promise* (not the result) means two requests arriving at once
   * share one load instead of starting two.
   */
  private load(): Promise<Pipeline> {
    this.loading ??= (async () => {
      // Imported lazily: the server starts instantly, and only pays for AI when it's used
      const { pipeline, env } = await import("@huggingface/transformers");
      if (this.options.modelPath) {
        env.allowRemoteModels = false;
        env.localModelPath = this.options.modelPath;
      }
      if (this.options.cacheDir) env.cacheDir = this.options.cacheDir;
      const started = Date.now();
      const extractor = await pipeline("feature-extraction", MODEL_ID, { dtype: this.options.dtype ?? "q8" });
      console.log(`[ai] embedding model ready in ${Date.now() - started} ms`);
      return extractor as unknown as Pipeline;
    })().catch((err) => {
      this.loading = null; // allow a retry on the next request instead of failing forever
      throw err;
    });
    return this.loading;
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.load();
    const vectors: number[][] = [];
    // Small batches keep memory use predictable on a small server
    for (let i = 0; i < texts.length; i += 16) {
      const output = await extractor(texts.slice(i, i + 16), { pooling: "cls", normalize: true });
      vectors.push(...(output.tolist() as number[][]));
    }
    return vectors;
  }

  async embedQuery(text: string): Promise<number[]> {
    const [vector] = await this.embedDocuments([QUERY_INSTRUCTION + text]);
    return vector;
  }
}

/** Used when AI is switched off: every call fails, and callers fall back to keyword search. */
export class DisabledEmbedder implements Embedder {
  readonly model = "disabled";
  readonly dimensions = 384;
  async embedDocuments(): Promise<number[][]> {
    throw new Error("Embeddings are turned off (AI_EMBEDDINGS=off)");
  }
  async embedQuery(): Promise<number[]> {
    throw new Error("Embeddings are turned off (AI_EMBEDDINGS=off)");
  }
}

/**
 * The text we embed for a link: everything that says what it's about.
 * Capped so one very long description can't dominate (the model reads ~512 word-pieces at most).
 */
export function linkEmbeddingText(link: {
  title: string;
  description?: string | null;
  notes?: string | null;
  siteName?: string | null;
  domain?: string | null;
  aiKeywords?: string | null;
}): string {
  return [link.title, link.description, link.notes, link.siteName ?? link.domain, link.aiKeywords]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);
}

/** pgvector accepts vectors written like JSON arrays: "[0.12,-0.03,...]" */
export function toPgVector(vector: number[]): string {
  return `[${vector.map((n) => Number(n.toFixed(6))).join(",")}]`;
}
