// Only the public HTML shell and build assets are eligible for offline fallback.
// Never cache API calls, OAuth callbacks or React server component responses.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const shell =
    request.mode === "navigate" &&
    ((url.pathname === "/account" && !url.search) ||
      /^\/(home|library|create|courses(\/[^/]+)?|guides\/[^/]+)$/.test(
        url.pathname,
      ));
  if (!shell && !url.pathname.startsWith("/_next/static/")) return;
  event.respondWith(
    fetch(request).catch(async () => {
      const cache = await caches.open("reader-shell-v1");
      return (
        (await cache.match(shell ? "/account" : request, {
          ignoreVary: true,
        })) ?? Response.error()
      );
    }),
  );
});
