import type { Embedder } from "../ai/embedder.js";
import { linkEmbeddingText } from "../ai/embedder.js";
import type { CategoriseInput, Classifier, CollectionForClassifier, Suggestion } from "./types.js";

/**
 * Suggests a collection by MEANING: compares the link's embedding with an
 * embedding of each collection.
 *
 * Why: the rule classifier only understands collection names it has topics for
 * ("Food", "Technology"). Measured on collections named the way people really
 * name things ("Yum", "Nerd stuff", "How minds work"), rules suggested nothing
 * for 10 of 15 links. Meaning-matching got 8 right and 1 wrong, and stayed quiet on the rest.
 *
 * Each collection is represented by:
 *   - the embedding of its name, description and keywords; and, once it has
 *     5+ links, blended with
 *   - the average embedding of its links (its "centroid"), so suggestions
 *     follow how YOU actually use the collection.
 *
 * Only a clear winner is suggested: the best score must be high enough AND
 * clearly ahead of the runner-up. Close calls are left to the next method.
 */
export class SimilarityClassifier implements Classifier {
  readonly name = "similarity";
  private nameVectors = new Map<string, number[]>(); // cache: collection text -> vector

  constructor(
    private readonly embedder: Embedder,
    private readonly options = { minScore: 0.5, minGap: 0.06, centroidWeight: 0.4, centroidMinLinks: 5 },
  ) {}

  async suggest(input: CategoriseInput, collections: CollectionForClassifier[]): Promise<Suggestion | null> {
    if (collections.length === 0) return null;
    const [linkVector] = await this.embedder.embedDocuments([linkEmbeddingText(input)]);

    const scored = [];
    for (const collection of collections) {
      const profile = await this.profile(collection);
      scored.push({ collection, score: dot(linkVector, profile), usedCentroid: this.usesCentroid(collection) });
    }
    scored.sort((a, b) => b.score - a.score);

    const [best, runnerUp] = scored;
    const gap = runnerUp ? best.score - runnerUp.score : 1;
    if (best.score < this.options.minScore || gap < this.options.minGap) return null; // not a clear winner

    return {
      collectionId: best.collection.id,
      confidence: gap >= 0.1 ? "high" : "medium",
      reasons: [
        best.usedCentroid
          ? `similar to the links already in ${best.collection.name}`
          : `similar in meaning to “${best.collection.name}”`,
      ],
      source: "similarity",
    };
  }

  private usesCentroid(c: CollectionForClassifier): boolean {
    return Boolean(c.centroid && (c.linkCount ?? 0) >= this.options.centroidMinLinks);
  }

  /** The vector that represents a collection */
  private async profile(c: CollectionForClassifier): Promise<number[]> {
    const text = [c.name, c.description, c.keywords.join(", ")].filter(Boolean).join("\n");
    let nameVector = this.nameVectors.get(text);
    if (!nameVector) {
      [nameVector] = await this.embedder.embedDocuments([text]);
      this.nameVectors.set(text, nameVector);
      if (this.nameVectors.size > 500) this.nameVectors.delete(this.nameVectors.keys().next().value!);
    }
    if (!this.usesCentroid(c)) return nameVector;
    const w = this.options.centroidWeight;
    return normalise(nameVector.map((x, i) => x * (1 - w) + c.centroid![i] * w));
  }
}

const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);

function normalise(v: number[]): number[] {
  const length = Math.hypot(...v) || 1;
  return v.map((x) => x / length);
}
