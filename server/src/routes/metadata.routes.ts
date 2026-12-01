import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { previewLink } from "../controllers/metadata.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const metadataRouter = Router();

metadataRouter.use(requireAuth);

/**
 * Fetching other websites costs time and bandwidth, and a stolen login could
 * be used to make our server hammer some site. So each user gets a budget:
 * 30 previews per 5 minutes is far more than a person pasting links needs.
 */
const previewLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => req.auth?.userId ?? "anonymous", // per user, not per IP
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: "rate_limited", message: "You're previewing links very quickly. Wait a few minutes and try again." },
    });
  },
});

metadataRouter.post("/", previewLimiter, previewLink);
