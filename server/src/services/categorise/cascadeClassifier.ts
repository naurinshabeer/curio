import type { CategoriseInput, Classifier, CollectionForClassifier, Suggestion } from "./types.js";

/**
 * Runs classifiers from cheapest to most expensive and stops at the first good answer:
 *
 *   1. rules, if confident       instant; tuned on common collection names
 *   2. similarity (meaning)      ~20 ms; understands unusual names, learns from your links
 *   3. rules, if only medium     better than nothing
 *   4. an LLM, if configured     slower and uses a free quota, so only for the hard cases
 *
 * If one step fails (model not loaded, API down), the cascade simply moves on.
 * This is a common pattern for AI features: cheap and predictable first, expensive last.
 */
export class CascadeClassifier implements Classifier {
  readonly name = "cascade";

  constructor(
    private readonly rules: Classifier,
    private readonly similarity: Classifier | null,
    private readonly llm: Classifier | null,
  ) {}

  async suggest(input: CategoriseInput, collections: CollectionForClassifier[]): Promise<Suggestion | null> {
    if (collections.length === 0) return null;

    const byRules = await this.rules.suggest(input, collections);
    if (byRules?.confidence === "high") return { ...byRules, source: "rules" };

    const bySimilarity = await safely(this.similarity, input, collections);
    if (bySimilarity) {
      // Two independent methods agreeing is a stronger signal than either alone
      const agrees = byRules?.collectionId === bySimilarity.collectionId;
      return {
        ...bySimilarity,
        confidence: agrees ? "high" : bySimilarity.confidence,
        reasons: agrees ? [...bySimilarity.reasons, ...byRules!.reasons].slice(0, 3) : bySimilarity.reasons,
      };
    }

    if (byRules) return { ...byRules, source: "rules" };

    return safely(this.llm, input, collections);
  }
}

async function safely(classifier: Classifier | null, input: CategoriseInput, collections: CollectionForClassifier[]) {
  if (!classifier) return null;
  try {
    return await classifier.suggest(input, collections);
  } catch (err) {
    console.warn(`[categorise] ${classifier.name} failed; moving on.`, err);
    return null;
  }
}
