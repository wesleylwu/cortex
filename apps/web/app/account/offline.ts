export async function cacheReader() {
  await navigator.serviceWorker.register("/reader-worker.js", {
    scope: "/account",
  });
  await navigator.serviceWorker.ready;
  const cache = await caches.open("reader-shell-v1");
  const urls = performance
    .getEntriesByType("resource")
    .map((entry) => new URL(entry.name))
    .filter(
      (url) =>
        url.origin === location.origin &&
        url.pathname.startsWith("/_next/static/") &&
        !url.pathname.includes("hot-update"),
    )
    .map((url) => url.href);
  await cache.addAll([...new Set(urls), "/account"]);
}

export async function sessionKey(token: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(bytes)).join("-");
}
