import { z } from "zod";
import { PIGMENTS } from "../types/models.js";

/** Rules for creating and editing collections. */

const name = z.string().trim().min(1, "Give the collection a name.").max(60, "Keep the name under 60 characters.");

const description = z
  .string()
  .max(280)
  .nullish()
  .transform((v) => (v?.trim() ? v.trim() : null));

// Extra words that help Curio's suggestions, e.g. ["bake", "oven"] for Food.
// Cleaned up: lower-case, trimmed, no blanks, no duplicates.
const keywords = z
  .array(z.string().max(40))
  .max(30, "Up to 30 keywords per collection.")
  .transform((list) => [...new Set(list.map((k) => k.trim().toLowerCase()).filter(Boolean))]);

export const CreateCollectionBody = z
  .object({
    name,
    description: description.optional(),
    color: z.enum(PIGMENTS).default("slate"),
    keywords: keywords.default([]),
  })
  .strict();

export const UpdateCollectionBody = z
  .object({
    name: name.optional(),
    description: description.optional(),
    color: z.enum(PIGMENTS).optional(),
    keywords: keywords.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to change.");

export type NewCollection = z.infer<typeof CreateCollectionBody>;
export type CollectionUpdate = z.infer<typeof UpdateCollectionBody>;
