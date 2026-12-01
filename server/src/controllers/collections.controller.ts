import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuth } from "../middleware/requireAuth.js";
import { CreateCollectionBody, UpdateCollectionBody } from "../schemas/collections.schema.js";
import * as collections from "../services/collections.service.js";

const IdParams = z.object({ id: z.uuid("Invalid collection id") });

/** GET /api/collections */
export const listCollections: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  res.json({ collections: await collections.listCollections(db) });
};

/** POST /api/collections  ->  201 Created */
export const createCollection: RequestHandler = async (req, res) => {
  const { db, userId } = getAuth(req);
  const input = CreateCollectionBody.parse(req.body);
  res.status(201).json({ collection: await collections.createCollection(db, userId, input) });
};

/** PATCH /api/collections/:id  (rename, recolour, change keywords) */
export const updateCollection: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const { id } = IdParams.parse(req.params);
  const input = UpdateCollectionBody.parse(req.body);
  res.json({ collection: await collections.updateCollection(db, id, input) });
};

/** DELETE /api/collections/:id  ->  204. Its links become Unsorted. */
export const deleteCollection: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const { id } = IdParams.parse(req.params);
  await collections.deleteCollection(db, id);
  res.status(204).end();
};
