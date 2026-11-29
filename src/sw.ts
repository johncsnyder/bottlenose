/// <reference lib="webworker" />
/**
 * Service worker: precaches the app shell so the app works offline.
 * Strategy is network-first (always fresh when online, cached when offline),
 * which also keeps local development painless.
 */

declare const self: ServiceWorkerGlobalScope;

// Replaced with a unique id at build time so each build gets a fresh cache.
const BUILD_ID = "__BUILD_ID__";
const CACHE = `bottlenose-${BUILD_ID}`;
const SHELL = [
  "./",
  "index.html",
  "main.js",
  "styles.css",
  "theme.css",
  "vendor/beercss/beer.min.css",
  "vendor/beercss/material-symbols-outlined.woff2",
  "vendor/beercss/material-symbols-subset.woff2",
  "vendor/fonts/inter-latin-wght-normal.woff2",
  "vendor/fonts/space-grotesk-latin-wght-normal.woff2",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "happy-dolphin.png",
  "happy-dolphin-dark.png",
  "margarita-dolphin.png",
  "peaceful-dolphin.png",
  "dolphin-splash.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() =>
      self.skipWaiting()
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        )
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (
    req.method !== "GET" || new URL(req.url).origin !== self.location.origin
  ) {
    return;
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () =>
        (await caches.match(req)) ??
          (req.mode === "navigate"
            ? (await caches.match("index.html"))!
            : Response.error())
      ),
  );
});
