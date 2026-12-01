import { Router } from "express";

/**
 * GET /api/health
 * A tiny endpoint that proves the server is up. Useful for local testing,
 * the frontend's connection check, and hosting platforms' health checks.
 */
export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.json({ status: "ok", service: "curio-api", time: new Date().toISOString() });
});
