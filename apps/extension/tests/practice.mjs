import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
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
  const popup = await context.newPage();
  const network = [];
  context.on("request", (r) => {
    if (/^https?:/.test(r.url())) network.push(r.url());
  });
  await popup.goto(
    "chrome-extension://" + new URL(worker.url()).host + "/popup.html",
  );
  const [page] = await Promise.all([
    context.waitForEvent("page"),
    popup.getByText("Practice course", { exact: false }).click(),
  ]);
  const extract = async () => page.getByText("Extract content").click();
  await extract();
  await page.getByText("3 of 3 sources have readable text.").waitFor();
  const output = await page.locator(".extraction").textContent();
  for (const text of [
    "Slide 3",
    "Page 2",
    "Rubisco",
    "stroma",
    "Plants use light energy",
  ])
    assert(output.includes(text), text);
  const [reader] = await Promise.all([
    context.waitForEvent("page"),
    page.getByText("Create offline outline").click(),
  ]);
  await reader.getByText("BIOLOGY 101 / Offline outline").waitFor();
  await reader.locator(".cite").last().click();
  assert((await reader.locator(".evidence").innerText()).includes("Slide 3"));
  await reader.getByText("Dashboard", { exact: true }).click();
  await reader.locator("article").first().waitFor();
  await reader.close();
  await page.getByLabel("Restricted reading").check();
  await extract();
  await page.getByText("3 of 4 sources have readable text.").waitFor();
  assert(await page.getByText("Create offline outline").isDisabled());
  await page.getByText("Clear all").click();
  await page
    .locator("input[type=file]")
    .setInputFiles(dir + "/practice/reading.pdf");
  await extract();
  await page.getByText("1 of 1 sources have readable text.").waitFor();
  assert((await page.locator(".source").textContent()).includes("stroma"));
  assert.equal(await page.getByLabel("Generation mode").count(), 0);
  assert.deepEqual(network, []);
  console.log("Practice course passed offline, including local file selection");
} finally {
  await context.close();
}
