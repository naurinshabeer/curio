import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env, isProduction } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiRouter } from "./routes/index.js";
import { serveClient } from "./serveClient.js";

/**
 * Builds the Express app without starting it. Keeping "build the app" separate
 * from "listen on a port" (server.ts) means the same app can run locally,
 * inside tests, or on a host like Render.
 */
export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  // In production a proxy (Render's load balancer) sits in front of us. Trusting one hop
  // makes req.ip the visitor's real address instead of the proxy's.
  if (isProduction) app.set("trust proxy", 1);
  app.use(
    helmet({
      // Content Security Policy: the browser may only load code from us, talk to us and
      // Supabase, and show images from https sites (link thumbnails come from anywhere).
      contentSecurityPolicy: {
        directives: {
          "img-src": ["'self'", "data:", "https:"],
          "connect-src": ["'self'", env.SUPABASE_URL, env.SUPABASE_URL.replace(/^https/, "wss")],
          "worker-src": ["'self'"],
          "manifest-src": ["'self'"],
        },
      },
    }),
  ); // sensible security headers
  app.use(
    cors({
      // Only our own frontend(s) may call the API from a browser.
      origin: env.CORS_ORIGINS,
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use(express.json({ limit: "100kb" })); // parse JSON bodies, reject huge ones

  app.use("/api", apiRouter);
  if (isProduction) serveClient(app); // the built React app, if client/dist exists

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
