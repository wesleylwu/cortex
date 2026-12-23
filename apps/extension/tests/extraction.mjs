import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  cpSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
// Model an installation where the student has granted optional download access.
// Keep the real build and browser profile unchanged.
const dir = mkdtempSync(tmpdir() + "/cortex-extract-");
cpSync(fileURLToPath(new URL("../.output/chrome-mv3", import.meta.url)), dir, {
  recursive: true,
});
const manifest = JSON.parse(readFileSync(dir + "/manifest.json", "utf8"));
manifest.host_permissions.push(...manifest.optional_host_permissions);
delete manifest.optional_host_permissions;
writeFileSync(dir + "/manifest.json", JSON.stringify(manifest));
const context = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: [
    "--disable-extensions-except=" + dir,
    "--load-extension=" + dir,
    "--no-proxy-server",
    "--host-resolver-rules=MAP * ~NOTFOUND",
  ],
});
try {
  context.setDefaultTimeout(6000);
  const worker =
    context.serviceWorkers()[0] ??
    (await context.waitForEvent("serviceworker"));
  const extension = new URL(worker.url()).host;
  const canvas = await context.newPage();
  await canvas.setContent(
    '<h1>Photosynthesis</h1><p style="break-before:page">Chlorophyll absorbs light</p>',
  );
  const pdf = await canvas.pdf();
  const requests = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "chrome-extension:") return route.continue();
    requests.push(url.href);
    if (url.pathname.endsWith("/modules"))
      return route.fulfill({
        contentType: "text/html",
        body: '<main><section class="context_module"><h2>Plants</h2><li><a href="/courses/42/pages/plants">Plant notes</a></li><li><a href="/courses/42/modules/items/1">Chapter PDF</a></li><li><a href="/courses/42/files/404">Private PDF</a></li></section></main>',
      });
    if (url.pathname.endsWith("/module_item_sequence"))
      return route.fulfill({
        json: { items: [{ current: { id: 1, type: "File", content_id: 22 } }] },
      });
    if (url.pathname.endsWith("/pages/plants"))
      return route.fulfill({
        json: {
          body: '<h2>Energy</h2><p>Plants capture sunlight.</p><script>hidden text</script><iframe src="https://docs.google.com/presentation/d/lecture/embed"></iframe><a href="/courses/42/files/22">Read chapter</a>',
        },
      });
    if (url.pathname.endsWith("/files/404/download"))
      return route.fulfill({ status: 403 });
    if (
      url.pathname.endsWith("/files/22/download") ||
      url.href === "https://docs.google.com/presentation/d/lecture/export/pdf"
    )
      return route.fulfill({ contentType: "application/pdf", body: pdf });
    return route.abort();
  });
  await canvas.goto("https://elearn.ucr.edu/courses/42/modules");
  await canvas.getByText("Study with Cortex").click();
  const panel = await context.newPage();
  panel.on("pageerror", (e) => console.error(e.message));
  await canvas.bringToFront();
  await panel.goto("chrome-extension://" + extension + "/sidepanel.html");
  await canvas.getByLabel("Select all loaded resources").check();
  await panel.getByLabel("Google Slides").waitFor();
  assert(
    !requests.some((r) => r.includes("/download") || r.includes("google.com")),
  );
  await panel.getByText("Extract content").click();
  await panel.getByText("Extract again").waitFor();
  console.log(await panel.locator(".extraction").innerText());
  assert.equal(await panel.locator(".source").count(), 4);
  while (await panel.locator(".source:not([open]) summary").count())
    await panel.locator(".source:not([open]) summary").first().click();
  const output = await panel.locator(".extraction").innerText();
  for (const text of [
    "Plants capture sunlight",
    "Page 2",
    "Slide 2",
    "Chlorophyll absorbs light",
    "3 of 4",
    "Download unavailable",
  ])
    assert(output.includes(text), text);
  assert(!output.includes("hidden text"));
  assert.equal(requests.filter((r) => r.includes("22/download")).length, 1);
  await panel.getByLabel("Google Slides").uncheck();
  await panel.getByText("Extract content").waitFor();
  assert.equal(await panel.locator(".source").count(), 0);
  console.log(
    "Extraction, locators, partial failure, deduplication and invalidation passed",
  );
} finally {
  await context.close();
  rmSync(dir, { recursive: true, force: true });
}
