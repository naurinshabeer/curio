import express, { type Express } from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * In production, one server does both jobs: the API under /api, and the built
 * React app (client/dist) for everything else. One address means the browser never
 * makes a cross-origin request, so there's no CORS to configure.
 *
 * Locally you still use Vite's dev server (npm run dev), which has live reload.
 */
const CLIENT_DIST = fileURLToPath(new URL("../../client/dist/", import.meta.url)); // from server/dist/ or server/src/

export function serveClient(app: Express): boolean {
  if (!existsSync(CLIENT_DIST + "index.html")) return false;

  app.use(
    express.static(CLIENT_DIST, {
      index: false, // index.html is sent below, with no-cache
      setHeaders(res, filePath) {
        // Built files have a content hash in their name, so they can be cached for a year.
        // Everything else (sw.js, manifest, icons) must be re-checked so updates arrive.
        res.setHeader("Cache-Control", filePath.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache");
      },
    }),
  );

  // Any other page (/collections, /ask, /share?url=...) is the same single-page app:
  // send index.html and let React Router show the right screen.
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(CLIENT_DIST + "index.html");
  });
  return true;
}
