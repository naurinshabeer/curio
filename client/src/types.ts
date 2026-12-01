/**
 * Shared shapes used across the frontend. These mirror the database tables
 * (see supabase/migrations) but in camelCase, which is what the API will return.
 */

export type ContentType =
  | "article"
  | "video"
  | "recipe"
  | "discussion"
  | "website"
  | "image"
  | "tool"
  | "other";

export type PigmentName =
  | "moss"
  | "plum"
  | "lagoon"
  | "ochre"
  | "brick"
  | "cobalt"
  | "rose"
  | "slate";

export interface Collection {
  id: string;
  name: string;
  description: string | null;
  color: PigmentName;
  keywords: string[];
  createdAt: string;
  linkCount?: number; // links in it (not counting archived)
  previewImages?: string[]; // up to 3 recent thumbnails, for the Collections page
}

export interface Link {
  id: string;
  url: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  domain: string;
  siteName: string | null;
  contentType: ContentType;
  collectionId: string | null; // null = unsorted
  notes: string | null;
  isFavourite: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string | null;
  aiKeywords?: string | null; // search words written by AI when the link was saved
  /** Only in search results: "meaning" = found by AI (similar meaning), not by matching words */
  matchedBy?: "keyword" | "meaning";
}

/** What POST /api/metadata returns: a suggested link, ready to be edited and saved. */
export interface LinkPreview {
  metadata: {
    url: string;
    title: string;
    description: string | null;
    thumbnailUrl: string | null;
    thumbnailWidth: number | null;
    thumbnailHeight: number | null;
    domain: string;
    siteName: string | null;
    contentType: ContentType;
  };
  warning: string | null;
  alreadySaved: { id: string; createdAt: string } | null;
}

/** Curio's guess at which collection a link belongs in, and why */
export interface Suggestion {
  collectionId: string;
  confidence: "high" | "medium";
  reasons: string[];
  /** rules = keywords and known sites; similarity = AI embeddings; ai = language model */
  source?: "rules" | "similarity" | "ai";
}

/** What the save form sends to POST /api/links */
export type NewLink = LinkPreview["metadata"] & {
  collectionId: string | null;
  categorySource?: "auto" | "manual";
  notes: string | null;
};

/** Fields that can be changed on a saved link (PATCH /api/links/:id) */
export type LinkUpdate = Partial<
  Pick<Link, "title" | "description" | "notes" | "collectionId" | "contentType" | "isFavourite" | "isArchived">
>;

/** Fields for creating or editing a collection */
export interface CollectionInput {
  name: string;
  description: string | null;
  color: PigmentName;
  keywords: string[];
}

/** POST /api/ask: an answer written from your saved links, citing them as [1], [2], ... */
export interface AskAnswer {
  answer: string;
  sources: { n: number; link: Link }[]; // every link the AI was shown
  cited: number[]; // the ones the answer actually used
}
