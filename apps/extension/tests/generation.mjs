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
    "--host-resolver-rules=EXCLUDE 127.0.0.1, MAP * ~NOTFOUND",
  ],
});
try {
  context.setDefaultTimeout(5000);
  const worker =
    context.serviceWorkers()[0] ??
    (await context.waitForEvent("serviceworker"));
  const popup = await context.newPage();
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
  await page.getByLabel("Generation mode").selectOption("ai");
  await page.getByLabel("Study instructions").fill("Focus on light");
  const generate = page.getByText("Generate with Gemini");
  assert(await generate.isDisabled());
  await page.getByLabel("Send this practice request to Gemini").check();
  const wait = context.waitForEvent("page");
  await generate.click();
  const guide = await wait.catch(async (e) => {
    console.log(await page.locator(".generation").innerText());
    throw e;
  });
  await guide.locator("h1").filter({ hasText: "Fixture guide" }).waitFor();
  assert.equal(await guide.locator(".cite").count(), 6);
  await guide.locator(".cite").last().click();
  assert((await guide.locator(".evidence").innerText()).includes("Slide 3"));
  console.log(
    "Practice selection → local API → simulated Gemini → six cited passages passed",
  );
} finally {
  await context.close();
}
