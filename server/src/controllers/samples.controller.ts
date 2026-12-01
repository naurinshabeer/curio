import type { RequestHandler } from "express";
import { getAuth } from "../middleware/requireAuth.js";
import { addSampleLibrary } from "../services/samples.service.js";

/** POST /api/samples: fill an empty library with examples */
export const createSamples: RequestHandler = async (req, res) => {
  const { db, userId } = getAuth(req);
  await addSampleLibrary(db, userId);
  res.status(201).json({ ok: true });
};
