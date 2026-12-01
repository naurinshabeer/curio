import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { ask } from "../controllers/ask.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";

export const askRouter = Router();

askRouter.use(requireAuth);

/**
 * Every question is a call to a paid-for (or free but rate-limited) AI provider.
 * 20 questions per 5 minutes per user protects your free quota from a stuck
 * client or a stolen login.
 */
const askLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.auth?.userId ?? "anonymous",
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: { code: "rate_limited", message: "That's a lot of questions. Wait a few minutes and ask again." } });
  },
});

askRouter.post("/", askLimiter, ask);
