import { Router } from "express";
import { categorise } from "../controllers/categorise.controller.js";
import { createSamples } from "../controllers/samples.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { collectionsRouter } from "./collections.routes.js";
import { aiRouter } from "./ai.routes.js";
import { askRouter } from "./ask.routes.js";
import { healthRouter } from "./health.routes.js";
import { linksRouter } from "./links.routes.js";
import { metadataRouter } from "./metadata.routes.js";

/**
 * Every feature gets its own router file, mounted here under /api.
 *
 *   GET    /api/health              is the server up? (public)
 *   POST   /api/metadata            preview a URL: title, image, type (fetched safely)
 *   GET    /api/links               search / filter / sort / page through your links
 *   GET    /api/links/surprise      one random, preferably forgotten, link
 *   GET    /api/links/:id/related   links closest in meaning (AI, embeddings)
 *   POST   /api/links               save a link
 *   PATCH  /api/links/:id           edit, move, favourite, archive
 *   DELETE /api/links/:id           delete for good
 *   POST   /api/links/:id/opened    record that you visited it
 *   GET    /api/collections         your collections
 *   POST   /api/collections         create one
 *   PATCH  /api/collections/:id     rename, recolour, change keywords
 *   DELETE /api/collections/:id     delete (its links become Unsorted)
 *   POST   /api/categorise          suggest a collection for a link
 *   POST   /api/samples             fill an empty library with examples
 *   GET    /api/ai/status           how many links still need an embedding
 *   POST   /api/ai/backfill         embed the next batch of older links
 *   POST   /api/ask                 answer a question from your saved links (AI, RAG)
 */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/metadata", metadataRouter);
apiRouter.use("/links", linksRouter);
apiRouter.use("/collections", collectionsRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/ask", askRouter);
apiRouter.post("/samples", requireAuth, createSamples);
apiRouter.post("/categorise", requireAuth, categorise);
