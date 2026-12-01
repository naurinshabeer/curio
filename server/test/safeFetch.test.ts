import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { createGuardedAgent, fetchHtml } from "../src/services/metadata/safeFetch.js";
import { assertSafeUrlShape } from "../src/services/metadata/urlSafety.js";

/**
 * These tests run a tiny web server on this computer (127.0.0.1).
 * Normally Curio refuses to fetch 127.0.0.1, which is the whole point.
 * So most tests "relax" the guard for this test server only; the first test
 * checks that the real guard does block it.
 */

let server: Server;
let base: string;

before(async () => {
  server = createServer((req, res) => {
    switch (req.url) {
      case "/page":
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        return res.end("<html><head><title>Hello</title></head></html>");
      case "/redirect":
        res.writeHead(302, { location: "/page" });
        return res.end();
      case "/redirect-to-private":
        res.writeHead(302, { location: "http://10.0.0.1/admin" });
        return res.end();
      case "/loop":
        res.writeHead(302, { location: "/loop" });
        return res.end();
      case "/pdf":
        res.writeHead(200, { "content-type": "application/pdf" });
        return res.end("%PDF");
      case "/huge":
        res.writeHead(200, { "content-type": "text/html" });
        return res.end("<title>Big</title>" + "x".repeat(3_000_000));
      default:
        res.writeHead(404);
        return res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

// Allows only our test server's name through the URL check; everything else gets the real check.
const allowTestServer = (url: URL) => {
  if (url.hostname !== "localhost") assertSafeUrlShape(url);
};
const relaxed = { dispatcher: createGuardedAgent(() => true), checkUrl: allowTestServer };

describe("fetchHtml", () => {
  it("blocks a hostname that resolves to a private address (the real guard)", async () => {
    // Skip the URL-shape check so the request reaches the DNS layer: the guarded lookup must stop it.
    await assert.rejects(fetchHtml(new URL(`${base}/page`), { checkUrl: () => {} }), { code: "blocked_url" });
  });

  it("fetches an HTML page", async () => {
    const page = await fetchHtml(new URL(`${base}/page`), relaxed);
    assert.match(page.html, /<title>Hello<\/title>/);
  });

  it("follows redirects and reports the final URL", async () => {
    const page = await fetchHtml(new URL(`${base}/redirect`), relaxed);
    assert.equal(page.finalUrl.pathname, "/page");
  });

  it("re-checks every redirect, refusing one that points at a private address", async () => {
    await assert.rejects(fetchHtml(new URL(`${base}/redirect-to-private`), relaxed), { code: "blocked_url" });
  });

  it("gives up on redirect loops", async () => {
    await assert.rejects(fetchHtml(new URL(`${base}/loop`), relaxed), /too many times/);
  });

  it("refuses things that aren't web pages", async () => {
    await assert.rejects(fetchHtml(new URL(`${base}/pdf`), relaxed), { code: "not_html" });
  });

  it("stops reading huge pages early", async () => {
    const page = await fetchHtml(new URL(`${base}/huge`), relaxed);
    assert.ok(page.html.length < 2_000_000, `read ${page.html.length} characters`);
  });
});
