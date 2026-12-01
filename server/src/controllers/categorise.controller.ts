import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuth } from "../middleware/requireAuth.js";
import { suggestCollection } from "../services/categorise/index.js";
import { CONTENT_TYPES } from "../types/models.js";

const Body = z.object({
  url: z.string().max(2048).default(""),
  title: z.string().max(300),
  description: z.string().max(1000).nullish().transform((v) => v ?? null),
  domain: z.string().max(253).default(""),
  siteName: z.string().max(120).nullish().transform((v) => v ?? null),
  contentType: z.enum(CONTENT_TYPES).default("website"),
});

/**
 * POST /api/categorise  { title, description, url, ... }  ->  { suggestion }
 * The save flow gets a suggestion with its preview; this endpoint lets the app
 * ask again later (for example after you edit a link's title).
 */
export const categorise: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  res.json({ suggestion: await suggestCollection(db, Body.parse(req.body)) });
};
