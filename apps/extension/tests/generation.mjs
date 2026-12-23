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
  // Never send test data to the developer's live API.
  await context.route("http://127.0.0.1:8000/**", async (route) => {
    const url = new URL(route.request().url());
    url.port = "18743";
    const response = await route.fetch({ url: url.href, maxRedirects: 0 });
    await route.fulfill({ response });
  });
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
  const [upload] = await Promise.all([
    context.waitForEvent("page"),
    popup.getByText("Study PDFs", { exact: false }).click(),
  ]);
  const { readFileSync } = await import("node:fs");
  const requests = [];
  upload.on("request", (r) => {
    if (r.url().endsWith("/pdf/generate")) requests.push(r.postDataJSON());
  });
  const file = (buffer) => ({
    name: "same-name.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await upload
    .locator("input[type=file]")
    .setInputFiles([
      file(readFileSync(dir + "/practice/reading.pdf")),
      file(readFileSync(dir + "/practice/slides.pdf")),
      file(Buffer.from("unreadable")),
    ]);
  await upload.getByLabel("Study instructions").fill("Focus on light");
  await upload.getByText("Extract content").click();
  await upload.getByText("2 of 3 sources have readable text.").waitFor();
  await upload.getByLabel("Generation mode").selectOption("ai");
  const submit = upload.getByText("Generate with Gemini");
  const consent = upload.getByLabel(/I confirm/);
  assert(await submit.isDisabled());
  await consent.check();
  assert(await submit.isDisabled());
  await upload.getByLabel("Continue with readable text only").check();
  await upload.getByLabel("1 · same-name.pdf · Page 1").uncheck();
  assert(!(await consent.isChecked()));
  await consent.check();
  await upload.getByLabel("Study instructions").fill("Change");
  assert(await submit.isDisabled());
  await upload.getByLabel("Study instructions").fill("Focus on light");
  await consent.check();
  await upload.getByLabel("Continue with readable text only").check();
  assert.equal(requests.length, 0);
  const [reader] = await Promise.all([
    context.waitForEvent("page"),
    submit.click(),
  ]);
  await reader.locator("h1").filter({ hasText: "Fixture guide" }).waitFor();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].settings.instructions, "Focus on light");
  assert.deepEqual(
    requests[0].pages.map((p) => [p.document, p.page]),
    [
      [1, 2],
      [2, 1],
      [2, 2],
      [2, 3],
    ],
  );
  assert(!JSON.stringify(requests).includes("same-name"));
  assert(!JSON.stringify(requests).includes("Thylakoids are"));
  assert(requests[0].pages[0].text.includes("Calvin cycle"));
  await reader.locator(".cite").first().click();
  const evidence = reader.locator(".evidence section");
  assert((await evidence.innerText()).includes("1 · same-name.pdf"));
  assert((await evidence.innerText()).includes("Page 2"));
  await reader.locator(".cite").last().click();
  assert((await evidence.innerText()).includes("2 · same-name.pdf"));
  assert((await evidence.innerText()).includes("Page 3"));
  console.log(
    "PDF consent, omissions, duplicate filenames, page selection and citations passed",
  );
} finally {
  await context.close();
}
