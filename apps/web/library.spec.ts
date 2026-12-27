import { installFixture, seed } from "./library-fixture";
import { chromium, expect, test, type Page } from "@playwright/test";
import pilots from "./pilot-fixture.json";

async function enter(page: Page) {
  await page.goto("/account");
  await page.getByText("Continue with Google").click();
  await page.getByText("Open library").click({ timeout: 5000 });
  await expect(page.getByText("No saved guides yet")).toBeVisible();
}

test("a new pilot has an empty personal library", async ({ page }) => {
  await enter(page);
});

test("reopen evidence and original after restarting Chrome", async ({
  baseURL,
}, info) => {
  const launch = () =>
    chromium.launchPersistentContext(info.outputPath("profile"), {
      channel: "chrome",
      baseURL,
    });
  let context = await launch();
  try {
    const first = await context.newPage();
    await enter(first);
    await seed(first);
    await first.getByText("Forest ecology").click();
    await first.getByRole("button", { name: /3. Canopy gaps/ }).press("Enter");
    await first
      .getByLabel("Study progress for Canopy gaps")
      .selectOption("Understood", { timeout: 3000 });
    await expect(first.getByText("1 of 4 understood")).toBeVisible();
    await first.getByText("Back to library").click();
    await expect(
      first
        .getByRole("region", { name: "Study guides" })
        .getByRole("article")
        .filter({ hasText: "Forest ecology" }),
    ).not.toContainText("42%");

    await context.close();
    context = await launch();
    await context.setOffline(true);
    const page = await context.newPage();
    await page.goto("/account");
    await page.getByText("Open library").click();
    await page.getByText("Forest ecology").click();
    await expect(
      page.getByRole("heading", { name: "Canopy gaps" }),
    ).toBeInViewport();
    await expect(page.getByLabel("Study progress for Canopy gaps")).toHaveValue(
      "understood",
    );
    await expect(
      page.getByLabel("Study progress for Forest layers"),
    ).toHaveValue("unmarked");
    await expect(
      page.getByText("Saplings tolerate shade.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Trees.*v2.*7/)).toBeVisible();
    await expect(page.getByText(/fictional-oak-2026/)).toBeVisible();
    await page.getByLabel("Guide version").selectOption("0");
    await page.getByText("Back to library").click();
    await page.getByText("Forest ecology").click();
    await expect(
      page.getByRole("heading", { name: "Original canopy survey" }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test("search content and combine filters across views", async ({ page }) => {
  await enter(page);
  await seed(page);
  const search = page.getByLabel("Search library");
  await expect(search).toBeVisible();
  await search.fill("ecology");
  await expect(page.getByText("Forest ecology")).toBeVisible();
  await search.fill("PHY");
  await expect(page.getByText("Dynamics")).toBeVisible();
  await search.fill("biodiversity");
  await expect(page.getByText("Forest ecology")).toBeVisible();
  await expect(page.getByText("Dynamics")).toHaveCount(0);
  await page.getByLabel("Course", { exact: true }).selectOption("BIO");
  await page.getByLabel("Term", { exact: true }).selectOption("Fall");
  await expect(page.getByText("Forest ecology")).toBeVisible();
  await page.getByLabel("Created from").fill("2026-11-01");
  await expect(page.getByText("No matching guides")).toBeVisible();
  await page.getByText("Clear filters").click();
  await page.getByText("Grid", { exact: true }).click();
  await page.getByLabel("Sort by").selectOption("Oldest");
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Forest ecology",
    "Dynamics",
  ]);
});

test("manage an independent copy and expire trash at 30 days", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-01T12:00Z"));
  await enter(page);
  await seed(page);
  const card = (name: string) =>
    page
      .locator("article:has(h3):not(:has(article))")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  const original = card("Forest ecology");
  await expect(original.getByText("Duplicate")).toBeVisible();
  await original.getByText("Duplicate").click();
  const copy = card("Forest ecology (copy)");
  await copy.getByText("Rename").click();
  await page.getByRole("dialog").getByLabel("Guide title").fill("Field notes");
  await page.getByRole("dialog").getByLabel("Guide title").press("Enter");
  const notes = card("Field notes");
  await notes.getByText("Favorite").click();
  await notes.getByText("Pin", { exact: true }).click();
  await expect(notes.getByText("Pin", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.reload();
  await page.getByText("Open library").click();
  await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText(
    "Field notes",
  );
  await page.getByText("Favorites", { exact: true }).click();
  await expect(original).toHaveCount(0);
  await notes.getByText("Move to trash").click();
  await page.getByText("Trash", { exact: true }).click();
  await expect(notes).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-31T11:59Z"));
  await notes.getByText("Restore").click();
  await page.getByText("All guides").click();
  await expect(original).toBeVisible();
  await notes.getByText("Move to trash").click();
  await original.getByText("Move to trash").click();
  await page.getByText("Trash", { exact: true }).click();
  await notes.getByText("Delete permanently").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete permanently" })
    .click();
  await expect(notes).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2027-01-30T11:59Z"));
  await page.getByText("Back to account").click();
  await page.getByText("Open library").click();
  await page.getByText("Trash", { exact: true }).click();
  await expect(page.getByText("Trash is empty")).toBeVisible();
});

test("switching pilots hides the previous library", async ({ page }) => {
  await enter(page);
  await seed(page);
  await page.getByText("Forest ecology").click();
  await page.getByText("Sign out").click();
  const discard = page.getByRole("button", { name: "Discard and sign out" });
  await expect(
    discard.or(page.getByLabel("Email address", { exact: true })),
  ).toBeVisible();
  if (await discard.isVisible()) await discard.click();
  await page
    .getByLabel("Email address", { exact: true })
    .fill("ben@example.org");
  await page.getByText("Send magic link").click();
  await expect(page.getByText(/Check your email/)).toBeVisible();
  const mail = await page.request.get(
    "http://127.0.0.1:3182/inbox?email=ben@example.org",
  );
  await page.goto(await mail.json());
  await page.getByText("Open library").click();
  await expect(page.getByText("No saved guides yet")).toBeVisible();
  await expect(page.getByText("Forest ecology")).toHaveCount(0);
});

test("failed writes are visible and leave saved titles intact", async ({
  page,
}) => {
  await enter(page);
  await seed(page);
  await expect(page.getByText("Forest ecology")).toBeVisible();
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page.getByText("Rename").first().click();
  await page.getByRole("dialog").getByLabel("Guide title").fill("New title");
  await page.getByRole("dialog").getByLabel("Guide title").press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not save" }),
  ).toBeVisible();
  await expect(page.getByText("Dynamics")).toBeVisible();
});

test("resume moved work after restart and find archived courses", async ({
  page,
}) => {
  await enter(page);
  await seed(page);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 4000 });
  await click("Forest ecology");
  await click("Back to library");
  await click("New course");
  await page.getByLabel("Course name").fill("BIO");
  await page.getByLabel("Academic term").fill("Spring");
  await click("Save course");
  const card = page
    .getByRole("region", { name: "Study guides" })
    .getByRole("article")
    .filter({ hasText: "Forest ecology" });
  await card.getByLabel("Move guide").selectOption({ label: "BIO · Spring" });
  await expect(card).toContainText("Spring");
  await click("Edit BIO · Spring");
  await page.getByLabel("Course name").fill("Trees");
  await page.getByLabel("Course color").fill("#123456");
  await click("Save course");
  await expect(
    page.getByRole("button", { name: "Trees · Spring", exact: true }),
  ).toBeVisible();
  await page.reload();
  await click("Open library");
  await click("Home");
  await expect(
    page
      .getByRole("region", { name: "Study guides" })
      .getByRole("article")
      .first(),
  ).toContainText("Forest ecology");
  await expect(card).toContainText("42%");
  await expect(card).toContainText("2 cited sources");
  await expect(card).toContainText("Last opened");
  await click("In progress");
  await expect(card).toBeVisible();
  await click("Favorites");
  await expect(card).toHaveCount(0);
  await click("Recent");
  await expect(card).toBeVisible();
  await click("Trees · Spring");
  await expect(
    page.getByRole("region", { name: "Study guides" }).getByRole("article"),
  ).toHaveCount(1);
  await page.getByLabel("Term", { exact: true }).selectOption("Spring");
  await click("Edit Trees · Spring");
  await page.getByLabel("Academic term").fill("Summer");
  await click("Save course");
  await expect(card).toContainText("Summer");
  await click("Edit Trees · Summer");
  await expect(page.getByLabel("Course color")).toHaveValue("#123456");
  await click("Archive course");
  await expect(
    page.getByRole("button", { name: "Archived", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(card).toContainText("Trees");
  await click("Home");
  await expect(card).toHaveCount(0);
  await click("Archived");
  await expect(card).toContainText("Trees");
});

test("Canvas imports match by origin, course ID and term independently of manual courses", async ({
  page,
}) => {
  await enter(page);
  await seed(page);
  await installFixture(page);
  await page.evaluate(async (owner) => {
    const { saveGuide } = (
      window as unknown as {
        fixtureLibrary: typeof import("./app/library-store");
      }
    ).fixtureLibrary;
    for (const [id, host, courseId, term] of [
      ["c", "north", "1", "Fall"],
      ["d", "north", "1", "Fall"],
      ["e", "south", "1", "Fall"],
      ["f", "north", "2", "Fall"],
      ["g", "north", "1", "Winter"],
    ]) {
      await saveGuide(owner, {
        id,
        title: "Import " + id,
        course: "BIO",
        term,
        progress: 0,
        created: Date.now() + id.charCodeAt(0),
        versions: [{ content: "Notes", citations: [] }],
        canvas: { origin: "https://" + host + ".example.org", courseId },
      });
    }
  }, pilots.ada);
  await page.reload();
  await page.getByText("Open library").click();
  await expect(
    page.getByLabel("Course", { exact: true }).locator("option"),
  ).toHaveCount(7);
  await page
    .getByRole("button", {
      name: "BIO · Fall · north.example.org #1",
      exact: true,
    })
    .click();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Import d",
    "Import c",
  ]);
});

test("inspect a contradictory citation on a phone with the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await seed(page);
  await page.getByText("Forest ecology").click();
  const cite = page.getByRole("button", { name: "Citation 2", exact: true });
  await cite.focus();
  const before = await cite.boundingBox();
  await page.context().setOffline(true);
  await cite.press("Enter");
  const evidence = page.getByRole("dialog", { name: "Evidence" });
  await expect(evidence.getByText(/Trees.*v3.*Slide 4/)).toBeInViewport();
  await expect(
    evidence.getByText("Saplings cannot tolerate shade."),
  ).toBeVisible();
  await expect(evidence.getByText(/Claim unverified/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cite).toBeFocused();
  expect(await cite.boundingBox()).toEqual(before);
});

test("signed-in shortcuts navigate without interrupting typing", async ({
  page,
}) => {
  await enter(page);
  const sidebar = page.getByRole("navigation", { name: "Library sidebar" });
  for (const name of [
    "Create study guide",
    "Recent",
    "Favorites",
    "All guides",
    "Settings",
    "Trash",
    "Back to account",
  ]) {
    await expect(
      sidebar.getByRole("button", { name, exact: true }),
    ).toBeVisible();
  }
  await sidebar.getByText("Home", { exact: true }).click();
  await page.keyboard.press("[");
  await expect(sidebar).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Open sidebar" }),
  ).toBeFocused();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await page.keyboard.type("n[");
  await expect(search).toHaveValue("n[");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Meta+/");
  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Meta+k");
  await expect(search).toBeFocused();
  await page.keyboard.type("Trash");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Trash is empty")).toBeVisible();
  await page.keyboard.press("n");
  await expect(page.getByLabel("Paste notes")).toBeVisible();
});
