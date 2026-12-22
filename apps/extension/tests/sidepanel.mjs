import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const dir = fileURLToPath(new URL("../.output/chrome-mv3", import.meta.url));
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
  context.setDefaultTimeout(5000);
  const worker =
    context.serviceWorkers()[0] ??
    (await context.waitForEvent("serviceworker"));
  const extension = new URL(worker.url()).host;
  const panelURL = "chrome-extension://" + extension + "/sidepanel.html";
  async function canvas(id) {
    const page = await context.newPage();
    page.on("pageerror", (e) => console.error(e.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/pages/notes"))
        return route.fulfill({
          json: {
            body: '<iframe src="https://docs.google.com/presentation/d/example/embed"></iframe>',
          },
        });
      if (!url.pathname.endsWith("/modules")) return route.abort();
      return route.fulfill({
        contentType: "text/html",
        body: `<main><div class="context_module"><h2>Week 1</h2><li><a href="/courses/${id}/pages/notes">Lecture ${id}</a></li><li><a href="/courses/${id}/files/22">PDF</a></li></div></main>`,
      });
    });
    await page.goto("https://elearn.ucr.edu/courses/" + id + "/modules");
    await page.getByText("Study with Cortex").click();
    await page.getByText("Exit study mode").waitFor();
    return page;
  }
  const first = await canvas(42);
  const contexts = await worker.evaluate(
    async () =>
      (await chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] }))
        .length,
  );
  console.log("Native panel contexts:", contexts);
  const panel = await context.newPage();
  panel.on("pageerror", (e) => console.error(e.message));
  await first.bringToFront();
  await panel.goto(panelURL);
  await panel.getByText("UCR · COURSE 42").waitFor();
  await first.getByLabel("Select Lecture 42").check();
  const child = panel.getByLabel("Google Slides");
  await child.waitFor();
  assert(await child.isChecked());
  await child.uncheck();
  await first.waitForFunction(
    () => document.querySelector("#cortex-links input")?.checked === false,
  );
  await panel.getByLabel("Template").selectOption("Cheat Sheet");
  await panel.getByText("Guide settings").click();
  assert.equal(await panel.getByLabel("Detail level").inputValue(), "Concise");
  await panel.getByLabel("Study instructions").fill("Review cell division");
  await panel.reload();
  await panel.getByText("UCR · COURSE 42").waitFor();
  assert.equal(
    await panel.getByLabel("Study instructions").inputValue(),
    "Review cell division",
  );
  const other = await canvas(77);
  await panel.getByText("UCR · COURSE 77").waitFor();
  assert.equal(await panel.getByLabel("Study instructions").inputValue(), "");
  assert.equal(await panel.getByText("Lecture 42").count(), 0);
  await other.close();
  await first.bringToFront();
  await panel.getByText("UCR · COURSE 42").waitFor();
  await panel.getByLabel("Remove Lecture 42").click();
  await first.waitForFunction(
    () =>
      document.querySelector('[aria-label="Select Lecture 42"]')?.checked ===
      false,
  );
  await first.getByLabel("Select all loaded resources").check();
  await panel.getByText("Clear all").click();
  await first.waitForFunction(
    () =>
      document.querySelector("#cortex-toolbar [role=status]").textContent ===
      "0 selected",
  );
  await first.getByText("Exit study mode").click();
  await panel.getByText("Start in Canvas").waitFor();
  console.log("Panel sync, guide settings, tab isolation and removal passed");
} finally {
  await context.close();
}
