import { guideAction, seed, fillGuideTitle } from "./library-fixture";
import { chromium, expect, test, type Page } from "@playwright/test";
import pilots from "./pilot-fixture.json";

async function enter(page: Page) {
  await page.goto("/library");
  await page.getByText("Continue with Google").click();
  await expect(page.getByText("No saved guides yet")).toBeVisible();
}

test("a new pilot has an empty personal library", async ({ page }) => {
  await enter(page);
});

test("reopen the guide and its citations after restarting Chrome", async ({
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
    const guideText = first.getByRole("region", { name: "Guide text" });
    await expect(guideText.locator("ul li")).toHaveText([
      "Mosses cover damp ground.",
      "Ferns grow in shade.",
    ]);
    await expect(guideText.locator("ol li")).toHaveText([
      "Observe the understory.",
      "Record the species.",
    ]);
    await expect(first.getByRole("progressbar", { name: "Reading progress" })).toHaveCount(0);
    await expect(first.getByLabel("Guide version")).toHaveCount(0);
    await expect(first.getByLabel(/Study progress for/)).toHaveCount(0);
    await first.getByRole("button", { name: /3. Canopy gaps/ }).press("Enter");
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
    await page.goto("/guides/a");
    await expect(
      page.getByRole("heading", { name: "Canopy gaps" }),
    ).toBeInViewport();
    await expect(
      page.getByText(/Source 1 · Trees · p\. 7/),
    ).toBeVisible();
    await expect(page.getByText(/fictional-oak-2026/)).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("search guide content and sort by last opened or A–Z", async ({ page }) => {
  await enter(page);
  await seed(page);
  const search = page.getByLabel("Search library");
  await expect(search).toBeVisible();
  await search.fill("ecology");
  await expect(page.getByText("Forest ecology")).toBeVisible();
  await search.fill("acceleration");
  await expect(page.getByText("Dynamics")).toBeVisible();
  await search.fill("biodiversity");
  await expect(page.getByText("Forest ecology")).toBeVisible();
  await expect(page.getByText("Dynamics")).toHaveCount(0);
  await search.fill("no matching content");
  await page.getByText("Clear search").click();
  await page.getByRole("button", { name: "Forest ecology", exact: true }).click();
  await page.getByText("Back to library").click();
  await page.getByText("Grid", { exact: true }).click();
  const sort = page.getByLabel("Sort by");
  const names = page.locator(".cards h3");
  await expect(sort.locator("option")).toHaveText(["Last opened", "A–Z"]);
  await expect(names).toHaveText(["Forest ecology", "Dynamics"]);
  await sort.selectOption("A–Z");
  await expect(names).toHaveText(["Dynamics", "Forest ecology"]);
  const card = page.locator(".cards article").filter({ hasText: "Forest ecology" });
  const favorite = card.getByRole("button", { name: "Favorite Forest ecology" });
  await favorite.click();
  await expect(favorite).toHaveAttribute("aria-pressed", "true");
  await card.getByRole("button", { name: "Guide actions for Forest ecology" }).click();
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  for (const label of [
    "Favorite Forest ecology",
    "Guide actions for Forest ecology",
  ]) {
    const control = card.locator(`button[aria-label="${label}"]`);
    await expect
      .poll(() =>
        control.evaluate((button) => {
          const bounds = button.getBoundingClientRect();
          const dialog = document.querySelector(".settings-panel")!;
          const x = bounds.x + bounds.width / 2;
          const y = bounds.y + bounds.height / 2;
          // Include the background control in hit testing to check paint order.
          const pointerEvents = button.style.pointerEvents;
          button.style.pointerEvents = "auto";
          try {
            return dialog.contains(document.elementFromPoint(x, y));
          } finally {
            button.style.pointerEvents = pointerEvents;
          }
        }),
      )
      .toBe(true);
  }
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  const meter = (await card.locator(".meter").boundingBox())!;
  await page.mouse.click(meter.x + meter.width / 2, meter.y + meter.height / 2);
  await expect(page).toHaveURL(/\/guides\/a$/);
  await page.getByText("Back to library").click();
  await page.getByRole("button", { name: "New folder" }).click();
  await page.getByLabel("Folder name").fill("Biology");
  await page.getByRole("button", { name: "Create folder" }).click();
  const folder = page.getByRole("region", { name: "Folders" }).getByRole("article");
  await card.dragTo(folder, { sourcePosition: { x: 20, y: 65 } });
  await expect(folder).toContainText("1 guide");
  await folder.getByRole("button", { name: "Folder actions for Biology" }).click();
  await expect(page.getByRole("menuitem", { name: "Rename folder" })).toBeVisible();
  await page.keyboard.press("Escape");
  const bounds = (await folder.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width - 8, bounds.y + bounds.height - 8);
  await expect(page).toHaveURL(/\/folders\//);
  await expect(card).toBeVisible();
});

test("manage a guide and expire trash at 30 days", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-01T12:00Z"));
  await enter(page);
  await seed(page);
  const card = (name: string) =>
    page
      .locator("article:has(h3):not(:has(article))")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  const original = card("Dynamics");
  const ecology = card("Forest ecology");
  await ecology.getByRole("button", { name: /Guide actions/ }).click();
  await expect(page.getByRole("menuitem", { name: "Duplicate" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await fillGuideTitle(page, "Field notes");
  const notes = card("Field notes");
  await notes.getByLabel(/^Favorite /).click();
  await guideAction(page, "Pin", notes);
  await expect(notes).toContainText("Pinned");
  await page.reload();
  await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText(
    "Field notes",
  );
  await page.getByText("Favorites", { exact: true }).click();
  await expect(original).toHaveCount(0);
  await guideAction(page, "Move to trash", notes);
  await page.getByText("Trash", { exact: true }).click();
  await expect(notes).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-31T11:59Z"));
  await guideAction(page, "Restore", notes);
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(original).toBeVisible();
  await guideAction(page, "Move to trash", notes);
  await guideAction(page, "Move to trash", original);
  await page.getByText("Trash", { exact: true }).click();
  await guideAction(page, "Delete permanently", notes);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete permanently" })
    .click();
  await expect(notes).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2027-01-30T11:59Z"));
  await page.getByRole("button", { name: "Home", exact: true }).click();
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
  await page.goto("/library");
  await page.getByText("Continue with Google").waitFor();
  await page
    .getByLabel("Email address", { exact: true })
    .fill("ben@example.org");
  await page.getByText("Send magic link").click();
  await expect(page.getByText(/Check your email/)).toBeVisible();
  const mail = await page.request.get(
    "http://127.0.0.1:3182/inbox?email=ben@example.org",
  );
  await page.goto(await mail.json());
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
  await guideAction(page, "Rename");
  await fillGuideTitle(page, "New title");
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not save" }),
  ).toBeVisible();
  await expect(page.getByText("Dynamics")).toBeVisible();
});

test("move guides between the Library and folders without losing reading progress", async ({
  page,
}) => {
  await enter(page);
  await seed(page);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Forest ecology");
  await click("Back to library");

  await click("New folder");
  await page.getByLabel("Folder name").fill("Biology");
  await click("Create folder");
  await click("New folder");
  await page.getByLabel("Folder name").fill("biology");
  await click("Create folder");
  await expect(
    page.getByText("A folder with that name already exists.", { exact: true }),
  ).toBeVisible();

  const folderCard = page
    .getByRole("region", { name: "Folders" })
    .getByRole("article");
  const ecology = page
    .locator(".guide-list article")
    .filter({ hasText: "Forest ecology" });
  await ecology.dragTo(folderCard);
  await expect(ecology).toHaveCount(0);
  await expect(folderCard).toContainText("1 guide");
  await page.getByLabel("Search library").fill("ecology");
  await expect(ecology).toBeVisible();
  await page.getByLabel("Search library").clear();

  const sidebar = page.getByRole("navigation", { name: "Library sidebar" });
  expect(await page.getByLabel("Search library").evaluate((input) =>
    !!(input.compareDocumentPosition(document.querySelector('[aria-label="Folders"]')!) &
      Node.DOCUMENT_POSITION_FOLLOWING)
  )).toBe(true);
  await sidebar.getByRole("button", { name: "Folder actions for Biology" }).click();
  await page.getByRole("menuitem", { name: "Rename folder" }).click();
  await page.getByLabel("Folder name").fill("Trees");
  await click("Save");
  await expect(page.getByRole("button", { name: "Trees", exact: true })).toBeVisible();
  await page.reload();
  await click("Trees");
  await expect(ecology).toContainText("42%");
  await expect(ecology).toContainText("2 cited sources");
  await page.getByLabel("Search library").fill("Dynamics");
  await expect(
    page.getByRole("button", { name: "Dynamics", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search library").clear();
  const folderURL = page.url();
  await ecology.getByRole("button", { name: "Forest ecology", exact: true }).click();
  await click("Back to library");
  await expect(page).toHaveURL(folderURL);
  await ecology
    .getByRole("button", { name: "Favorite Forest ecology" })
    .click();
  await click("Favorites");
  await expect(ecology).toBeVisible();
  await click("Home");
  await expect(page.getByRole("button", { name: "Recent", exact: true })).toHaveCount(0);
  await expect(ecology).toContainText("Last opened");
  await click("Trees");
  await ecology
    .getByRole("button", { name: "Guide actions for Forest ecology" })
    .press("Enter");
  await page
    .getByRole("menuitem", { name: "Move to…", exact: true })
    .press("Enter");
  await page
    .getByLabel("Move guide")
    .selectOption({ label: "Top level of Library" });
  await click("Move");
  await expect(page.getByText("This folder is empty")).toBeVisible();
  await click("Back to Library");
  await guideAction(page, "Move to…", ecology);
  await page.getByLabel("Move guide").selectOption({ label: "Folder · Trees" });
  await click("Move");
  await expect(ecology).toHaveCount(0);

  await sidebar.getByRole("button", { name: "Folder actions for Trees" }).click();
  await page.getByRole("menuitem", { name: "Delete folder" }).click();
  await click("Delete folder");
  await expect(ecology).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Archived", exact: true }),
  ).toHaveCount(0);
});

test("legacy and archived course guides retain their grouping in the Library", async ({
  page,
}) => {
  await page.goto("/library");
  await page.evaluate(async (owner) => {
    localStorage.setItem(
      JSON.stringify(["creation", owner, "personal"]),
      JSON.stringify({
        title: "Independent draft",
        notes: "An unfinished guide",
        files: [],
        excluded: [],
        settings: {
          template: "Notes",
          depth: "Standard",
          order: "Topic",
          include: ["Key concepts", "Terminology"],
          instructions: "",
          supplemental: false,
        },
      }),
    );
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("cortex-" + owner, 40);
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = () => {
        const db = request.result;
        const guides = db.createObjectStore("guides", { keyPath: "id" });
        guides.createIndex("trashed", "trashed");
        const courses = db.createObjectStore("courses", { keyPath: "id" });
        courses.createIndex("[term+name]", ["term", "name"]);
        courses.createIndex(
          "[canvas.origin+canvas.courseId+term]",
          ["canvas.origin", "canvas.courseId", "term"],
          { unique: true },
        );
        db.createObjectStore("removed");
        db.createObjectStore("sync");
        db.createObjectStore("preferences", { keyPath: "id" });
        db.createObjectStore("settings", { keyPath: "id" });
        for (const [id, name, term, title, archived] of [
          ["fall", "Biology", "Fall", "Fall notes", false],
          ["winter", "Biology", "Winter", "Winter notes", true],
          [
            "personal",
            "Independent study",
            "Personal",
            "Personal notes",
            false,
          ],
        ] as const) {
          courses.add({ id, name, term, color: "#123456", archived });
          guides.add({
            id,
            courseId: id,
            course: name,
            term,
            title,
            created: 0,
            progress: 42,
            versions: [{ content: "Notes", citations: [] }],
          });
        }
      };
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
    });
  }, pilots.ada);
  await page.getByText("Continue with Google").click();
  await expect(
    page.getByRole("button", { name: "Personal notes", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Winter notes", exact: true }),
  ).toHaveCount(0);
  for (const term of ["Fall", "Winter"]) {
    await page
      .getByRole("navigation")
      .getByRole("button", { name: "Biology (" + term + ")", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: term + " notes", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".guide-list")).toContainText("42%");
  }
  await expect(
    page.getByRole("button", { name: "Archived", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Back to Library", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Create study guide", exact: true })
    .click();
  await expect(page.getByLabel("Paste notes")).toHaveValue(
    "An unfinished guide",
  );
});

test("read compact citations and navigate Contents on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await seed(page);
  await page.getByText("Forest ecology").click();
  const section = page.getByRole("button", { name: /3. Canopy gaps/ });
  await expect(section).toBeHidden();
  await expect(page.locator(".guide-citations")).toHaveText(
    "Source 1 · Trees · p. 7 • Source 2 · Trees · slide 4",
  );
  await expect(page.getByRole("button", { name: /Citation/ })).toHaveCount(0);
  await expect(page.getByText("Saplings cannot tolerate shade.")).toHaveCount(0);
  await page.context().setOffline(true);
  await page.getByText("Contents", { exact: true }).press("Enter");
  await section.press("Enter");
  await expect(section).toBeHidden();
  await expect(page.getByRole("heading", { name: "Canopy gaps" })).toBeInViewport();
  await expect(page.getByText("Back to library")).toBeVisible();
  await expect(page.getByText("Back to workspace")).toHaveCount(0);
});

test("a completed guide reopens at the end after a reload", async ({
  page,
}) => {
  await enter(page);
  await seed(page);
  await page.getByText("Forest ecology").click();
  await expect(
    page.getByRole("button", { name: /3. Canopy gaps/ }),
  ).toBeVisible();
  const contents = (await page.locator(".contents-list").boundingBox())!;
  const notes = (await page.getByLabel("Guide text").boundingBox())!;
  expect(contents.x + contents.width).toBeLessThan(notes.x);
  expect(notes.width).toBeGreaterThan(contents.width * 2);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: /3. Canopy gaps/ }),
  ).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 1100 });
  const guideText = page.getByLabel("Guide text");
  const remaining = () =>
    guideText.evaluate((pane) => pane.scrollHeight - pane.clientHeight - pane.scrollTop);
  await guideText.press("End");
  await expect.poll(remaining).toBeLessThanOrEqual(1);
  await page.getByText("Back to library").click();
  await expect(page.locator("article").filter({ hasText: "Forest ecology" })).toContainText("100%");
  await page.getByRole("button", { name: "Forest ecology", exact: true }).click();
  await page.reload();
  await expect(page.getByText("Back to library")).toBeVisible();
  await expect.poll(remaining).toBeLessThanOrEqual(1);
});

test("the Library keeps sidebar folder links and workspace search still works", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "New folder" }).click();
  await page.getByLabel("Folder name").fill("Biology");
  await page.getByRole("button", { name: "Create folder" }).click();
  const sidebar = page.getByRole("navigation", { name: "Library sidebar" });
  await sidebar.getByRole("button", { name: "Biology", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Biology", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Keyboard shortcuts" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Search workspace" }).click();
  const search = page.getByRole("combobox", {
    name: "Guides, folders and actions",
  });
  await search.fill("Trash");
  await expect(page.getByRole("option", { name: "Trash Action" })).toHaveCSS(
    "cursor",
    "pointer",
  );
  await search.press("Enter");
  await expect(page.getByText("Trash is empty")).toBeVisible();
});

test("the default format applies to new guides and can be overridden", async ({
  page,
}) => {
  await enter(page);
  await expect(page.getByRole("button", { name: "Profile menu" })).toHaveCount(0);
  const profile = page.getByRole("button", { name: "Account menu" });
  await expect(profile.locator(".avatar")).toHaveCSS("width", "42px");
  await expect(profile.locator(".avatar")).toHaveCSS("height", "34px");
  await profile.click();
  await expect(page.getByRole("menuitem")).toHaveText(["Sign out"]);
  await page.keyboard.press("Escape");
  await page.getByText("Settings", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  await test
    .info()
    .attach("Desktop account", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  for (const name of ["Account", "Appearance", "Study preferences", "Data & privacy"]) {
    await expect(dialog.getByRole("region", { name, exact: true })).toBeVisible();
  }
  await expect(dialog.getByRole("tab")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Dark mode" }).click();
  await expect(dialog.getByRole("button", { name: "Light mode" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dialog).toBeInViewport();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await test
    .info()
    .attach("Mobile study preferences", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  await dialog.getByRole("button", { name: "Cheat sheet" }).click();
  await dialog.getByText("Save defaults").click();
  await expect(dialog.getByRole("region", { name: "Study preferences" }).getByRole("status")).toContainText("Defaults saved");
  await page.keyboard.press("Escape");
  await page.reload();
  await page.getByLabel("Open sidebar").click();
  await page.getByRole("button", { name: "Create study guide" }).click();
  await page.getByLabel("Paste notes").fill("Personal preferences");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cheat sheet", pressed: true })).toBeVisible();
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Notes", pressed: true })).toBeVisible();
});
