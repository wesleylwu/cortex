import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("Home shows three sample guides and their reading progress", async ({
  page,
}) => {
  await expect(page.getByText("Sample workspace")).toBeVisible();
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText("Graph algorithms");
  await expect(cards.first()).toContainText("6 sources");
  await expect(cards.first()).toContainText("12 min ago");
  await expect(cards.first()).toContainText("68%");
  const boxes = await cards.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().top),
  );
  expect(new Set(boxes).size).toBe(1);
});

test("search, favorite and course filters combine and reset", async ({
  page,
}) => {
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(5);
  await page.getByRole("button", { name: "In progress" }).click();
  await expect(rows).toHaveCount(5);
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByLabel("Filter by course").selectOption("BIOL 005A");
  await expect(rows).toHaveCount(2);
  await rows
    .first()
    .getByRole("button", { name: /Favorite Cellular/ })
    .click();
  await page
    .getByRole("main")
    .getByRole("button", { name: "Favorites", exact: true })
    .click();
  await expect(rows).toHaveCount(2);
  await page.getByRole("searchbox").fill("glycolysis");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Cellular respiration");
  await page.getByRole("searchbox").fill("graphs");
  await expect(page.getByText("No matching guides")).toBeVisible();
  await page.getByText("Reset filters").click();
  await expect(rows).toHaveCount(5);
});

test("keyboard commands respect typing, focus and navigation", async ({
  page,
}) => {
  const nav = page.getByRole("navigation");
  const search = page.getByRole("combobox", {
    name: "Guides, courses and actions",
  });
  await nav.getByText("Library").click();
  await expect(page.getByRole("listitem")).toHaveCount(7);
  await nav.getByText("CS 141").click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page
    .getByRole("main")
    .getByRole("button", { name: "CS 141", exact: true })
    .click();
  await page.getByLabel("Filter by course").selectOption("BIOL 005A");
  await expect(nav.getByText("BIOL 005A")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.keyboard.press("[");
  await expect(
    page.getByRole("button", { name: "Open sidebar" }),
  ).toBeFocused();
  await expect(nav).toBeHidden();
  await page.keyboard.press("Control+k");
  await expect(search).toBeFocused();
  const focus = await search.evaluate((input) => {
    const style = getComputedStyle(input);
    return (
      parseFloat(style.outlineWidth) > 0 &&
      style.outlineColor !== "rgba(0, 0, 0, 0)" &&
      style.outlineColor !== getComputedStyle(document.body).backgroundColor
    );
  });
  expect(focus).toBe(true);
  await page.keyboard.type("n[");
  await expect(search).toHaveValue("n[");
  await expect(nav).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("n");
  await expect(
    page.getByRole("dialog", { name: "Create study guide" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Meta+/");
  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test.describe("On a phone", () => {
  test.use({
    viewport: { width: 375, height: 812 },
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  test("phone navigation, reduced motion and theme selection", async ({
    page,
  }) => {
    const body = page.locator("body");
    await expect(body).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.getByRole("navigation")).toBeHidden();
    expect(await body.evaluate((b) => b.scrollWidth)).toBeLessThanOrEqual(375);
    const cards = page.getByRole("article");
    expect((await cards.nth(1).boundingBox())!.y).toBeGreaterThan(
      (await cards.first().boundingBox())!.y,
    );
    const open = page.getByRole("button", { name: "Open sidebar" });
    await expect(open).toHaveCSS("transition-duration", "0s");
    await open.click();
    await page.getByText("Settings", { exact: true }).click();
    const theme = page.getByLabel("Theme");
    await theme.selectOption("system");
    await expect(body).toHaveCSS("color-scheme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(body).toHaveCSS("color-scheme", "light");
    await theme.selectOption("dark");
    await expect(body).toHaveCSS("color-scheme", "dark");
    await theme.selectOption("light");
    await expect(body).toHaveCSS("color-scheme", "light");
  });

  test.describe("before hydration", () => {
    test.use({ javaScriptEnabled: false });
    test("Home is visible", async ({ page }) => {
      await expect(page.getByText("Continue studying")).toBeVisible();
    });
  });
});
test("sample guides remain usable when connectivity drops", async ({
  page,
  context,
}) => {
  await page.getByRole("searchbox").fill("Library");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listitem")).toHaveCount(7);
  await context.setOffline(true);
  await expect(page.getByText(/Offline/)).toBeVisible();
  await page.getByText("Graph algorithms", { exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Breadth-first search");
});
