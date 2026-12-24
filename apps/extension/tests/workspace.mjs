// Exercise packaged assets without contacting Canvas or installing into a user profile.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({ colorScheme: "light" });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://cortex.test") return route.abort();
    return route.fulfill({
      path: fileURLToPath(
        new URL("../.output/chrome-mv3" + url.pathname, import.meta.url),
      ),
    });
  });
  context.setDefaultTimeout(6000);
  const popup = await context.newPage();
  await popup.goto("https://cortex.test/popup.html");
  const [page] = await Promise.all([
    context.waitForEvent("page"),
    popup.getByRole("link", { name: /Session guides/ }).click(),
  ]);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Explore sample guides");
  assert.equal(await page.locator("article").count(), 3);
  assert.equal(
    await page
      .locator(".layout")
      .evaluate((el) => getComputedStyle(el).display),
    "grid",
  );
  const search = page.getByRole("searchbox");
  await search.fill("DNA");
  assert.equal(await page.locator("article").count(), 1);
  await search.fill("");
  await click("Favorite DNA structure");
  await click("Favorites");
  assert.equal(await page.locator("article").count(), 2);
  await click("Home");
  await click("Resume studying");
  await page.getByText("Mark understood").first().click();
  await click("Focus");
  await click("Exit focus");
  await page.setViewportSize({ width: 390, height: 840 });
  await click("[3]");
  await page.getByText("Slide 8").waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Close evidence");
  await click("Dashboard");
  await page.getByText(/1\/3 understood/).waitFor();
  await click("Dark mode");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Exit sample library");
  await page.getByText("No saved guides yet.").waitFor();
  console.log("Packaged dashboard and reader passed");
} finally {
  await browser.close();
}
