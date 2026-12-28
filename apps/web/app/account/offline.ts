export async function cacheReader() {
  await navigator.serviceWorker.register("/reader-worker.js", {
    scope: "/",
  });
  await navigator.serviceWorker.ready;
  const cache = await caches.open("reader-shell-v1");
  const urls = performance
    .getEntriesByType("resource")
    .map((entry) => new URL(entry.name))
    .filter(
      (url) =>
        url.origin === location.origin &&
        !url.search &&
        url.pathname.startsWith("/_next/static/") &&
        !url.pathname.includes("hot-update"),
    )
    .map((url) => url.href);
  // Fetch the public shell anonymously, even on a signed-in page.
  const [shell, ...assets] = await Promise.all(
    ["/account", "/icon.svg", ...new Set(urls)].map(async (url) => {
      const response = await fetch(url, {
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
      });
      if (
        !response.ok ||
        /private|no-store/i.test(response.headers.get("cache-control") ?? "")
      )
        throw Error("Not a public asset");
      return { url, response };
    }),
  );
  await Promise.all(
    assets.map(({ url, response }) => cache.put(url, response)),
  );
  await cache.put(shell.url, shell.response);
}

export async function sessionKey(token: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(bytes)).join("-");
}
