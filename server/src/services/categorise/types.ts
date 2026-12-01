import type { ContentType } from "../../types/models.js";

/**
 * The contract every categoriser follows. Today there is one implementation
 * (RuleClassifier). An AI-based one can be added later by writing another class
 * with the same `suggest` method. Nothing that calls it has to change.
 */

/** What we know about a link when suggesting a collection for it */
export interface CategoriseInput {
  url: string;
  title: string;
  description: string | null;
  domain: string;
  siteName: string | null;
  contentType: ContentType;
  /** collectionId -> how many of your links from this same site are already in it */
  history?: Record<string, number>;
}

/** The parts of a collection a classifier may look at */
export interface CollectionForClassifier {
  id: string;
  name: string;
  description: string | null;
  keywords: string[];
  /** Average meaning-vector of the links already in it (see migration 0004), if known */
  centroid?: number[] | null;
  linkCount?: number;
}

export interface Suggestion {
  collectionId: string;
  confidence: "high" | "medium";
  reasons: string[]; // short, human-readable: "looks like a recipe", "mentions “python”"
  /** Which method made the suggestion: shown in the app and handy when debugging */
  source?: "rules" | "similarity" | "ai";
}

export interface Classifier {
  readonly name: string;
  suggest(input: CategoriseInput, collections: CollectionForClassifier[]): Promise<Suggestion | null>;
}
