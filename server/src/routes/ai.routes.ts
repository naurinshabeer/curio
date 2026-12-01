import { Router } from "express";
import * as controller from "../controllers/ai.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.get("/status", controller.status);
aiRouter.post("/backfill", controller.backfill);
