// Offline support. Always asks the network first so visitors get the latest
// version, and falls back to the last copy it saved when there is no connection.
const CACHE = "01-discount-calculator";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const page = await fetch("./", { cache: "no-cache" });
      const html = await page.clone().text();
      await cache.put("./", page);
      // The page's scripts, styles and images, so the first offline visit works too.
      const files = [...html.matchAll(/(?:src|href)="(\.\/[^"#?]+)"/g)].map((m) => m[1]);
      await cache.addAll([...new Set(files)]);
    })(),
  );
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request.mode === "navigate" ? "./" : request, response.clone());
        return response;
      } catch {
        const saved = request.mode === "navigate" ? await cache.match("./") : await cache.match(request);
        return saved ?? Response.error();
      }
    })(),
  );
});
