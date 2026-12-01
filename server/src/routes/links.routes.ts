import { Router } from "express";
import * as controller from "../controllers/links.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const linksRouter = Router();

linksRouter.use(requireAuth); // every /api/links route needs a logged-in user

linksRouter.get("/", controller.listLinks);
linksRouter.get("/surprise", controller.surprise); // defined before "/:id" routes so "surprise" isn't read as an id
linksRouter.post("/", controller.createLink);
linksRouter.get("/:id/related", controller.related);
linksRouter.patch("/:id", controller.updateLink);
linksRouter.delete("/:id", controller.deleteLink);
linksRouter.post("/:id/opened", controller.markOpened);
