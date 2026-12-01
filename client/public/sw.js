/*
 * Curio's service worker: a small script the browser runs in the background,
 * between the app and the network. It does two jobs:
 *
 * 1. Makes Curio installable. Chrome only offers "Install app" for sites that have one.
 * 2. Makes the app open instantly, and show its frame (not a dinosaur) when offline:
 *    - Pages: try the network first, fall back to the last copy we saved.
 *    - /assets/*: Vite puts a hash of the content in every file name
 *      (index-BtfweE8Z.js), so a given name never changes; serve it from the cache.
 *    - /api/* and other websites: never touched. Your library is always live data.
 *
 * Written by hand (no plugin) so you can read every line. Plain JavaScript because
 * the browser loads it directly, without Vite.
 */
const CACHE = "curio-v1";
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/favicon-64.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting(); // a new version takes over without waiting for every tab to close
});

self.addEventListener("activate", (event) => {
  // Delete caches from older versions of this file
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Opening a page (/, /collections, /share?url=...): it's a single-page app, so all are index.html
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put("/", copy));
          }
          return response;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});
