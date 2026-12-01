import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuth } from "../middleware/requireAuth.js";
import { getLinkPreview } from "../services/metadata/index.js";
import { StepTimer } from "../utils/timing.js";

const Body = z.object({ url: z.string().min(1, "Paste a web address.").max(2048) });

/** POST /api/metadata  { url }  ->  { metadata, warning, alreadySaved } */
export const previewLink: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const { url } = Body.parse(req.body);
  const timer = new StepTimer();
  const preview = await getLinkPreview(url, db, timer);
  res.setHeader("Server-Timing", timer.header());
  console.log(`[timing] preview ${preview.metadata.domain}: ${timer.summary()}`);
  res.json(preview);
};
