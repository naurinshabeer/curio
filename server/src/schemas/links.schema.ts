import { z } from "zod";
import { CONTENT_TYPES } from "../types/models.js";

/**
 * The rules for data the browser may send when saving a link.
 * Kept in its own file (with no database or .env imports) so tests can load it on their own.
 */

// Optional text: trims it, and turns "" into null so the database stores "no value"
const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((v) => (v?.trim() ? v.trim() : null));

export const CreateBody = z
  .object({
    url: z.string().min(1).max(2048),
    // The preview includes `domain`. We accept it but ignore it: the server works the
    // domain out from the URL itself, because the browser's copy can't be trusted.
    domain: z.string().max(253).optional(),
    title: z.string().trim().min(1, "Give the link a title.").max(300),
    description: optionalText(1000),
    thumbnailUrl: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .nullish()
      .transform((v) => v ?? null),
    thumbnailWidth: z.number().int().positive().max(20000).nullish().transform((v) => v ?? null),
    thumbnailHeight: z.number().int().positive().max(20000).nullish().transform((v) => v ?? null),
    siteName: optionalText(120),
    contentType: z.enum(CONTENT_TYPES).default("website"),
    collectionId: z.uuid().nullish().transform((v) => v ?? null),
    // "auto" if the user kept Curio's suggestion, "manual" if they picked one themselves
    categorySource: z.enum(["auto", "manual"]).optional(),
    notes: optionalText(5000),
  })
  .strict();

/**
 * PATCH /api/links/:id: change some fields of a saved link.
 * Every field is optional ("only send what changed"), but at least one is required.
 */
export const UpdateBody = z
  .object({
    title: z.string().trim().min(1, "Give the link a title.").max(300).optional(),
    description: optionalText(1000).optional(),
    notes: optionalText(5000).optional(),
    collectionId: z.uuid().nullable().optional(), // null = move to Unsorted
    contentType: z.enum(CONTENT_TYPES).optional(),
    isFavourite: z.boolean().optional(),
    isArchived: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to change.");

export type LinkUpdate = z.infer<typeof UpdateBody>;

/**
 * GET /api/links?q=cake&collection=<id>&type=recipe&sort=newest&offset=30
 * Query strings are always text, so booleans arrive as "true"/"false" and numbers as "30";
 * z.coerce and the transforms turn them into real values.
 */
const flag = z
  .enum(["true", "false"])
  .optional()
  .transform((v) => v === "true");

export const ListQuery = z.object({
  q: z.string().max(200).optional(),
  collection: z.union([z.uuid(), z.literal("unsorted")]).optional(),
  type: z.enum(CONTENT_TYPES).optional(),
  favourites: flag,
  archived: flag,
  sort: z.enum(["newest", "oldest", "relevance"]).default("newest"),
  limit: z.coerce.number().int().min(1).max(60).default(30),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

export type LinkListQuery = z.infer<typeof ListQuery>;
