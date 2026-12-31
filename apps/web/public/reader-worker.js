// Only the public HTML shell and build assets are eligible for offline fallback.
// Never cache API calls, OAuth callbacks or React server component responses.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const shell =
    request.mode === "navigate" &&
    ((url.pathname === "/account" && !url.search) ||
      /^\/(home|library|create|(courses|folders)(\/[^/]+)?|guides\/[^/]+)$/.test(
        url.pathname,
      ));
  const asset =
    !url.search &&
    (url.pathname === "/icon.svg" || url.pathname.startsWith("/_next/static/"));
  if (!shell && !asset) return;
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
