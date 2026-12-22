import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const fixture = `<main><div id="content"><div id="context_modules">
<div class="context_module"><div class="ig-header"><button class="name">Week one</button></div>
<ul><li><a class="ig-title" href="/courses/42/modules/items/101">Lecture PDF</a></li>
<li><a href="/courses/42/pages/notes">Lecture notes</a></li>
<li class="locked"><a class="ig-title" href="/courses/42/modules/items/103">Locked</a></li></ul></div>
<div data-testid="module-container"><h2>Week two</h2>
<ul id="next"><li><a href="/courses/42/pages/notes?module_item_id=125">Repeated notes</a></li>
<li><a href="/courses/42/files/140">Handout</a></li>
<li class="external_tool"><a href="/courses/42/modules/items/201">Launch</a></li>
<li><a target="_blank" href="/courses/42/modules/items/203">New tab</a></li>
<li><a href="https://example.org/slides" data-testid="module-item-title">Slides</a></li></ul></div>
</div></div></main>`;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", console.error);
  const requests = [];
  const slides = "https://docs.google.com/presentation/d/testDeck/edit";
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push([request.method(), url.origin, url.pathname]);
    if (url.origin !== "https://elearn.ucr.edu") return route.abort();
    if (url.pathname.endsWith("module_item_sequence")) {
      const id = Number(url.searchParams.get("asset_id"));
      if (id === 203) return route.fulfill({ status: 403 });
      return route.fulfill({
        json: {
          items: [
            {
              current: {
                id,
                type: id === 101 ? "File" : "ExternalTool",
                external_url: id === 202 ? slides : undefined,
              },
            },
          ],
        },
      });
    }
    if (url.pathname.endsWith("/pages/notes"))
      return route.fulfill({
        json: {
          body:
            '<iframe src="' +
            slides +
            '"></iframe><a href="' +
            slides.replace("testDeck", "externalOnly") +
            '">Slides</a>',
        },
      });
    return route.fulfill({ contentType: "text/html", body: fixture });
  });
  const bundle = (ext) =>
    fileURLToPath(
      new URL(
        "../.output/chrome-mv3/content-scripts/canvas." + ext,
        import.meta.url,
      ),
    );
  async function load(path) {
    await page.goto("https://elearn.ucr.edu/courses/42/" + path);
    await page.evaluate(() => {
      window.chrome.runtime = {
        id: "fixture",
        getManifest: () => ({ name: "Cortex" }),
      };
    });
    await page.addStyleTag({ path: bundle("css") });
    await page.addScriptTag({ path: bundle("js") });
  }
  await load("modules/items/101");
  assert.equal(await page.locator("#cortex-toolbar").count(), 0);
  await load("modules?test=1");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const check = (name) =>
    page.getByRole("checkbox", { name: "Select " + name, exact: true });
  const boxes = page.locator(".cortex-select");
  assert.equal(await boxes.count(), 0);
  await button("Study with Cortex").click();
  assert.equal(await boxes.count(), 7);
  await check("Lecture notes").press("Space");
  await page.getByText("Include Google Slides").waitFor();
  assert.equal(await page.locator("#cortex-links input").count(), 1);
  for (const title of ["Launch", "New tab", "Slides"])
    assert.equal(await check(title).count(), 0);
  assert(await check("Repeated notes").isChecked());
  assert(await check("module Week one").evaluate((el) => el.indeterminate));
  await check("module Week one").click();
  await page.getByText("2 selected").waitFor();
  await check("all loaded resources").click();
  await page.getByText("3 selected").waitFor();
  await page.locator("#next").evaluate((ul) => {
    ul.innerHTML += '<li><a href="/courses/42/files/130">New PDF</a></li>';
  });
  await check("New PDF").waitFor();
  assert(await check("Handout").isChecked());
  assert(
    await check("all loaded resources").evaluate((el) => el.indeterminate),
  );
  await button("Exit study mode").click();
  assert.equal(await boxes.count(), 0);
  assert.equal(
    await page.getByRole("link", { name: "Lecture PDF" }).getAttribute("href"),
    "/courses/42/modules/items/101",
  );
  await button("Study with Cortex").click();
  await page.getByText("3 selected").waitFor();
  await button("Clear").click();
  await page.getByText("0 selected").waitFor();
  assert.equal(await page.locator("#cortex-toolbar").count(), 1);
  await page
    .locator("#next")
    .evaluate((ul) =>
      ul.insertAdjacentHTML(
        "beforeend",
        '<li><a href="/courses/42/modules/items/202">Opaque item</a></li>',
      ),
    );
  await check("Opaque item").click();
  await check("Opaque item").waitFor({ state: "detached" });
  await page.getByText("0 selected").waitFor();
  assert(
    !requests.some(
      ([, origin, path]) =>
        origin !== "https://elearn.ucr.edu" || path.endsWith("/items/202"),
    ),
  );
  assert.equal(page.context().pages().length, 1);
  console.log("Canvas-only selection and embedded slides passed");
} finally {
  await browser.close();
}
