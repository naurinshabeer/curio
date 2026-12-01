import type { RequestHandler } from "express";
import { z } from "zod";
import { getAuth } from "../middleware/requireAuth.js";
import { embedLinkSafely, embedQuerySafely } from "../services/ai/embeddings.service.js";
import { addKeywordsInBackground, resetKeywords } from "../services/ai/keywords.service.js";
import * as links from "../services/links.service.js";
import { domainOf } from "../services/metadata/extract.js";
import { parseUserUrl } from "../services/metadata/urlSafety.js";
import { CreateBody, ListQuery, UpdateBody } from "../schemas/links.schema.js";

/**
 * Controllers translate HTTP into service calls:
 * read + validate the request -> call the service -> send the response.
 * They contain no database code of their own.
 */

const IdParams = z.object({ id: z.uuid("Invalid link id") });

/** POST /api/links */
export const createLink: RequestHandler = async (req, res) => {
  const { db, userId } = getAuth(req);
  const { domain: _ignored, ...body } = CreateBody.parse(req.body);
  // Never trust the client's idea of the URL or domain: re-check and derive them here.
  const url = parseUserUrl(body.url);
  const link = await links.createLink(db, userId, { ...body, url: url.toString(), domain: domainOf(url) });
  await embedLinkSafely(db, userId, link); // so it's findable by meaning straight away
  res.status(201).json({ link });
  addKeywordsInBackground(db, userId, link); // AI search words, after you've got your answer
};

/** GET /api/links?q=&collection=&type=&favourites=&archived=&sort=&limit=&offset= */
export const listLinks: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const query = ListQuery.parse(req.query);
  // When searching, also turn the search text into an embedding so Postgres can match by meaning
  const embedding = query.q?.trim() ? await embedQuerySafely(query.q) : null;
  res.json(await links.listLinks(db, query, embedding));
};

const SurpriseQuery = z.object({ exclude: z.uuid().optional() });

/** GET /api/links/surprise?exclude=<id>  ->  { link } (or link: null if the library is empty) */
export const surprise: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const { exclude } = SurpriseQuery.parse(req.query);
  res.json({ link: await links.pickSurprise(db, exclude ?? null) });
};

/** PATCH /api/links/:id */
export const updateLink: RequestHandler = async (req, res) => {
  const { db, userId } = getAuth(req);
  const { id } = IdParams.parse(req.params);
  const patch = UpdateBody.parse(req.body);
  const topicChanged = patch.title !== undefined || patch.description !== undefined;
  if (topicChanged) await resetKeywords(db, id); // they described the old text
  const link = await links.updateLink(db, id, patch);
  // The words changed, so the meaning might have too
  if (topicChanged || patch.notes !== undefined) await embedLinkSafely(db, userId, link);
  res.json({ link });
  if (topicChanged) addKeywordsInBackground(db, userId, link);
};

/** DELETE /api/links/:id  ->  204 No Content (success, nothing to send back) */
export const deleteLink: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const { id } = IdParams.parse(req.params);
  await links.deleteLink(db, id);
  res.status(204).end();
};

/** POST /api/links/:id/opened */
export const markOpened: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const { id } = IdParams.parse(req.params);
  res.json({ link: await links.markLinkOpened(db, id) });
};

/** GET /api/links/:id/related  ->  { links }: "You also saved..." */
export const related: RequestHandler = async (req, res) => {
  const { db } = getAuth(req);
  const { id } = IdParams.parse(req.params);
  res.json({ links: await links.relatedLinks(db, id) });
};
