/**
 * Two shapes for the same data:
 * - *Row types: exactly what Postgres returns (snake_case columns).
 * - DTOs ("data transfer objects"): what the API sends to the frontend (camelCase).
 * Keeping them separate means a column rename doesn't silently break the frontend.
 */

export const CONTENT_TYPES = ["article", "video", "recipe", "discussion", "website", "image", "tool", "other"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const PIGMENTS = ["moss", "plum", "lagoon", "ochre", "brick", "cobalt", "rose", "slate"] as const;
export type PigmentName = (typeof PIGMENTS)[number];

export interface CollectionRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: PigmentName;
  keywords: string[];
  position: number;
  created_at: string;
  updated_at: string;
}

export interface LinkRow {
  id: string;
  user_id: string;
  collection_id: string | null;
  url: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  domain: string;
  site_name: string | null;
  content_type: ContentType;
  category_source: "auto" | "manual" | null;
  notes: string | null;
  is_favourite: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  last_opened_at: string | null;
  ai_keywords?: string | null; // migration 0006; null = not generated yet
  open_count: number;
}

export interface CollectionDto {
  id: string;
  name: string;
  description: string | null;
  color: PigmentName;
  keywords: string[];
  createdAt: string;
  linkCount?: number; // filled in by listCollections
  previewImages?: string[];
}

export interface LinkDto {
  id: string;
  url: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  domain: string;
  siteName: string | null;
  contentType: ContentType;
  collectionId: string | null;
  notes: string | null;
  isFavourite: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string | null;
  aiKeywords: string | null; // search words written by AI (migration 0006)
  matchedBy?: "keyword" | "meaning"; // in search results: did the words match, or only the meaning?
}

export const toCollectionDto = (row: CollectionRow): CollectionDto => ({
  id: row.id,
  name: row.name,
  description: row.description,
  color: row.color,
  keywords: row.keywords ?? [],
  createdAt: row.created_at,
});

export const toLinkDto = (row: LinkRow): LinkDto => ({
  id: row.id,
  url: row.url,
  title: row.title,
  description: row.description,
  thumbnailUrl: row.thumbnail_url,
  domain: row.domain,
  siteName: row.site_name,
  contentType: row.content_type,
  collectionId: row.collection_id,
  notes: row.notes,
  isFavourite: row.is_favourite,
  isArchived: row.is_archived,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  lastOpenedAt: row.last_opened_at,
  aiKeywords: row.ai_keywords ?? null,
});
