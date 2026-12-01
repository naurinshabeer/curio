import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuth } from "../middleware/requireAuth.js";
import { suggestCollection } from "../services/categorise/index.js";
import { CONTENT_TYPES } from "../types/models.js";
import { StepTimer } from "../utils/timing.js";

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
 * The save dialog calls this right after the preview arrives, so the preview
 * shows straight away and the suggestion fills in a moment later.
 */
export const categorise: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const input = Body.parse(req.body);
  const timer = new StepTimer();
  const suggestion = await suggestCollection(db, input);
  timer.mark(suggestion?.source ?? "none"); // which step decided: rules, similarity or ai
  res.setHeader("Server-Timing", timer.header());
  console.log(`[timing] categorise ${input.domain}: ${timer.summary()}`);
  res.json({ suggestion });
};
