import { version } from "$app/env";
import { assets, immutable } from "$app/manifest";
import { self } from "$app/service-worker";

const CACHE = `app-${version}`;
/** Every page is the same single-page app. */
const SHELL = "/";
/** Paths the server answers, which must never come from the cache. */
const SERVER_PATHS = ["/api/", "/auth/", "/live/", "/sounds/"];
/** Static files the app doesn't fetch, such as Cloudflare's `_headers`. */
const SERVER_FILES = /^[._]/;
const FILES = [
  SHELL,
  ...immutable.map(({ path }) => `/${path}`),
  ...assets
    .filter(({ path }) => !SERVER_FILES.test(path))
    .map(({ path }) => `/${path}`),
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "update") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (SERVER_PATHS.some((path) => url.pathname.startsWith(path))) return;

  const key = request.mode === "navigate" ? SHELL : url.pathname;
  event.respondWith(
    caches
      .match(key, { cacheName: CACHE })
      .then((cached) => cached ?? fetch(request)),
  );
});
