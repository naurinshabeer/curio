import { Router } from "express";
import * as controller from "../controllers/collections.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const collectionsRouter = Router();

collectionsRouter.use(requireAuth);

collectionsRouter.get("/", controller.listCollections);
collectionsRouter.post("/", controller.createCollection);
collectionsRouter.patch("/:id", controller.updateCollection);
collectionsRouter.delete("/:id", controller.deleteCollection);
