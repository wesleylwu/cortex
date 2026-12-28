import { reviewMaterials } from "./creator-navigation";
import { expect, test } from "@playwright/test";
import pilots from "./pilot-fixture.json";

test("library requests enforce the authenticated pilot on reads and writes", async ({
  request,
}) => {
  for (const [token, status] of [
    ["invalid", 401],
    ["guest", 403],
    ["ben", 403],
  ] as const) {
    for (const method of ["GET", "PUT"]) {
      const response = await request.fetch(
        "/api/library?owner=" + pilots.sync,
        {
          method,
          headers: { Authorization: "Bearer " + token },
          data:
            method === "PUT"
              ? { revision: 0, guides: [], courses: [] }
              : undefined,
        },
      );
      expect(response.status()).toBe(status);
    }
  }
});

import { guideAction, seed, fillGuideTitle } from "./library-fixture";
import type { Page } from "@playwright/test";
async function login(page: Page, name = "sync") {
  await page.goto("/library");
  const email = name + "@example.org";
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByText("Send magic link").click();
  await expect(page.getByText(/Check your email/)).toBeVisible();
  await page.goto(
    await (
      await page.request.get("http://127.0.0.1:3182/inbox", {
        params: { email },
      })
    ).json(),
  );
  await page.getByLabel("Profile menu").waitFor();
}
test("a second profile merges offline edits and cannot restore a permanently deleted copy", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  await login(page);
  await seed(page, pilots.sync);
  await page.getByLabel("Theme").selectOption("dark");
  await page.getByText("Forest ecology").click();
  await page
    .getByLabel("Study progress for Canopy gaps")
    .selectOption("Understood");
  await expect(page.getByText("1 of 4 understood")).toBeVisible();
  await page.getByText("Back to library").click();
  const other = await browser.newPage({ baseURL });
  try {
    await login(other);
    await expect(other.getByText("Forest ecology")).toBeVisible();
    await expect(other.getByLabel("Theme")).toHaveValue("dark");
    await other.getByText("Forest ecology").click();
    await expect(
      other.getByLabel("Study progress for Canopy gaps"),
    ).toHaveValue("understood", { timeout: 10000 });
    await other.getByText("Citations").click();
    await expect(
      other.getByText("Saplings tolerate shade.", { exact: true }),
    ).toBeVisible();
    await other.keyboard.press("Escape");
    await other.getByText("Back to library").click();
    await other.context().setOffline(true);
    await other
      .getByLabel(/^Favorite /)
      .first()
      .click();
    await guideAction(page, "Rename");
    await fillGuideTitle(page, "New title");
    await expect(page.getByText("New title")).toBeVisible();
    const remote = async () =>
      (
        await (
          await page.request.get("/api/library?owner=" + pilots.sync, {
            headers: { Authorization: "Bearer sync" },
          })
        ).json()
      ).library.guides;
    await expect
      .poll(remote)
      .toContainEqual(expect.objectContaining({ title: "New title" }));
    await other.context().setOffline(false);
    await expect
      .poll(remote)
      .toContainEqual(
        expect.objectContaining({ title: "New title", favorite: true }),
      );
    await expect(other.getByText("New title")).toBeVisible();
    await other.context().setOffline(true);
    await guideAction(other, "Rename");
    await fillGuideTitle(other, "Offline title");
    await expect(other.getByText("Offline title")).toBeVisible();
    await guideAction(page, "Rename");
    await fillGuideTitle(page, "Online title");
    await expect
      .poll(remote)
      .toContainEqual(expect.objectContaining({ title: "Online title" }));
    await other.context().setOffline(false);
    await other.getByText("Online title").click();
    await expect(other.getByLabel("Guide version")).toContainText(
      "Conflict · Offline title",
    );
    await other.getByText("Back to library").click();
    await other.context().setOffline(true);
    await guideAction(page, "Move to trash");
    await page.getByText("Trash", { exact: true }).click();
    await expect
      .poll(remote)
      .toContainEqual(expect.objectContaining({ trashed: expect.any(Number) }));
    await guideAction(page, "Restore");
    await expect
      .poll(async () =>
        (await remote()).some((g: { trashed?: number }) => g.trashed),
      )
      .toBe(false);
    await page.getByRole("button", { name: "Library", exact: true }).click();
    await guideAction(page, "Move to trash");
    await page.getByText("Trash", { exact: true }).click();
    await guideAction(page, "Delete permanently");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete permanently" })
      .click();
    await expect.poll(remote).toHaveLength(1);
    await other.context().setOffline(false);
    await expect(other.getByText("Online title")).toHaveCount(0);
    await expect(remote()).resolves.toHaveLength(1);
    await page.getByRole("button", { name: "Library", exact: true }).click();
    await page.getByText("Create study guide", { exact: true }).click();
    await page
      .getByLabel("Paste notes")
      .fill("Do not synchronize my private draft");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByLabel("Instructions").fill("private instructions");
    await page.getByRole("button", { name: "Detailed" }).click();
    await page.getByText("Save template").click({ timeout: 3000 });
    await page.getByRole("dialog").getByLabel("Template name").fill("Midterm");
    await page.getByRole("dialog").getByLabel("Template name").press("Enter");
    await other.getByText("Create study guide", { exact: true }).click();
    await expect(other.getByLabel("Paste notes")).toHaveValue("");
    await other.getByLabel("Paste notes").fill("Example");
    await other.getByRole("button", { name: "Continue", exact: true }).click();
    await other.getByLabel("Saved presets").selectOption({ label: "Midterm" });
    await expect(
      other.getByRole("button", { name: "Detailed", pressed: true }),
    ).toBeVisible();
    await expect(other.getByLabel("Instructions")).toHaveValue("");
    await other.getByRole("button", { name: "Back", exact: true }).click();
    await expect(other.getByLabel("Paste notes")).toHaveValue("Example");
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Discard and sign out" })
      .click();
    await expect(page.getByText("Continue with Google")).toBeVisible();
    await expect
      .poll(async () =>
        JSON.stringify(await page.context().storageState({ indexedDB: true })),
      )
      .not.toMatch(/private instructions|my private draft|fictional-oak-2026/);
    await login(page, "ben");
    await expect(page.getByText("No saved guides yet")).toBeVisible();
  } finally {
    await other.close();
  }
});

test("expired trash cannot return in a later upload", async ({ request }) => {
  const url = "/api/library?owner=" + pilots.expiry;
  const headers = { Authorization: "Bearer expiry" };
  const guide = {
    id: "expired",
    title: "Expired",
    versions: [{ content: "Secret", citations: [] }],
  };
  for (const revision of [0, 1]) {
    const response = await request.put(url, {
      headers,
      data: {
        revision,
        library: {
          guides: [
            {
              ...guide,
              trashed: revision ? undefined : Date.now() - 31 * 86400000,
            },
          ],
          courses: [],
          preferences: [],
          settings: [],
          deleted: [],
        },
      },
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).library.guides).toEqual([]);
  }
});

test("deleting before the first upload is acknowledged survives reconnect", async ({
  page,
}) => {
  await login(page, "retry");
  let lost = false;
  await page.route("**/api/library?*", async (route) => {
    if (lost) return route.abort();
    if (route.request().method() !== "PUT") return route.continue();
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    lost = true;
    return route.abort();
  });
  await seed(page, pilots.retry);
  await expect.poll(() => lost).toBe(true);
  await guideAction(page, "Move to trash");
  await page.getByText("Trash", { exact: true }).click();
  await guideAction(page, "Delete permanently");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete permanently" })
    .click();
  await expect(page.getByText("Trash is empty")).toBeVisible();
  await page.unroute("**/api/library?*");
  await page.reload();
  await expect(page.getByText("Library synced")).toBeVisible();
  const result = await page.request.get("/api/library?owner=" + pilots.retry, {
    headers: { Authorization: "Bearer retry" },
  });
  expect((await result.json()).library.guides).toHaveLength(1);
});

test("offline outlines and their copies stay on this device during successful sync", async ({
  page,
}) => {
  await login(page, "private");
  await expect
    .poll(() =>
      page.evaluate(
        async () => !!(await caches.match("/account", { ignoreVary: true })),
      ),
    )
    .toBe(true);
  const cached = await page.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys()).map(async (key) =>
          (await (await caches.open(key)).keys()).map((request) => request.url),
        ),
      )
    ).flat(),
  );
  for (const url of cached)
    expect(new URL(url).pathname + new URL(url).search).toMatch(
      /^\/(account$|icon\.svg$|_next\/static\/[^?]+$)/,
    );
  await page.context().setOffline(true);
  for (const route of ["/home", "/courses", "/library"]) {
    await page.goto(route);
    await expect(page.getByText(/Sync paused/)).toBeVisible();
    await expect(page).toHaveURL(route);
  }
  const uploads: string[] = [];
  page.on("request", (r) => {
    if (r.postData()) uploads.push(r.postData()!);
  });
  await page.getByRole("button", { name: "Create study guide" }).click();
  await page.getByLabel("Paste notes").fill("A private canopy survey.");
  await reviewMaterials(page);
  await page.getByText("Save offline outline").click();
  await page.getByText("Back to library").click();
  await guideAction(page, "Duplicate");
  await expect(
    page.getByText("Study guide (copy)", { exact: true }),
  ).toBeVisible();
  const synced = page.waitForResponse(
    (r) =>
      r.url().includes("/api/library?") &&
      r.request().method() === "PUT" &&
      r.request().postData()?.includes("dark") === true &&
      r.ok(),
  );
  await page.getByLabel("Theme").selectOption("dark");
  await page.context().setOffline(false);
  await synced;
  expect(uploads.join("")).not.toContain("private canopy");
  await page.reload();
  await page.getByText("Study guide (copy)", { exact: true }).click();
  await page.getByText("Citations").click();
  await expect(
    page.getByText("A private canopy survey.", { exact: true }).first(),
  ).toBeVisible();
});
