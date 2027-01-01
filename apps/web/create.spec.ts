import { seed } from "./library-fixture";
import { reviewMaterials } from "./creator-navigation";
import { readFileSync } from "node:fs";
import { chromium, test, expect, type Page } from "@playwright/test";

async function start(page: Page) {
  await page.goto("/library");
  await page.getByText("Continue with Google").click();
  await resume(page);
}
async function resume(page: Page) {
  await page.getByRole("button", { name: "Create study guide" }).click();
}
test("draft format resumes locally before generation approval", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.postData()?.includes("private canopy")) sent.push(r.url());
  });
  await start(page);
  const next = page.getByRole("button", { name: "Continue", exact: true });
  await expect(next).toBeDisabled();
  await expect(next).toHaveCSS("cursor", "not-allowed");
  await page.getByLabel("Paste notes").fill("x".repeat(60001));
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Paste notes").fill("A private canopy survey.");
  await expect(next).toHaveCSS("cursor", "pointer");
  await next.click();
  const formats = page.getByRole("group", { name: "Guide format" });
  await expect(formats.getByRole("button")).toHaveText(["Notes", "Cheat sheet"]);
  await expect(formats.getByRole("button", { name: "Notes", pressed: true })).toBeVisible();
  await expect(formats.getByRole("button", { name: "Cheat sheet" })).toHaveCSS(
    "cursor",
    "pointer",
  );
  await formats.getByRole("button", { name: "Cheat sheet" }).click();
  await page
    .getByRole("textbox", { name: "Instructions" })
    .fill("Compare trees");
  await page.reload();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Instructions" })).toHaveValue(
    "Compare trees",
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("button", { name: "Generate", exact: true })).toBeDisabled();
  expect(sent).toEqual([]);
});

test("review duplicate PDFs, reconnect and approve only included material", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/generate")) sent.push(r.postData()!);
  });
  await start(page);
  const pdf = (buffer: Buffer) => ({
    name: "same.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  const files = ["reading", "slides"].map((name) =>
    pdf(readFileSync("../extension/public/practice/" + name + ".pdf")),
  );
  await page
    .getByLabel("Choose PDFs")
    .setInputFiles([...files, files[0], pdf(Buffer.from("broken"))], {
      timeout: 3000,
    });
  const first = page.getByText("1 · same.pdf", { exact: true });
  await expect(page.getByText("Expected a readable PDF.")).toBeVisible();
  await expect(first).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose PDFs" })).toHaveCSS("cursor", "pointer");
  await expect(page.getByText(/Stacks of thylakoids/)).toHaveCount(0);
  await page.getByLabel("Paste notes").fill("Synthetic sunlight.");
  await page.reload();
  await page.getByLabel("Reconnect 1").setInputFiles(files[0]);
  await expect(first).toBeVisible();
  await page.getByLabel("Reconnect 2").setInputFiles(files[1]);
  await expect(page.getByText(/Reconnect 3/)).toBeVisible();
  await reviewMaterials(page);
  await expect(page.getByText(/daily jobs? remaining/)).toBeVisible();
  await expect(page.getByText(/resets|Exact request to Cortex|Gemini/)).toHaveCount(0);
  const approve = page.getByLabel(/I approve submitting/);
  const submit = page.getByRole("button", { name: "Generate", exact: true });
  await approve.check();
  await expect(submit).toBeDisabled();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Instructions" })
    .fill("Simulate provider timeout");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(approve).not.toBeChecked();
  await page.getByLabel("Accept omissions").check();
  await expect(submit).toBeDisabled();
  expect(sent).toEqual([]);
  await approve.check();

  await submit.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Generation failed" }),
  ).toBeVisible();
  await expect(approve).not.toBeChecked();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Instructions" })
    .fill("Focus on light");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Accept omissions").check();
  await approve.check();
  await submit.click();
  await expect(page.getByText("Citations")).toBeVisible();
  expect(sent).toHaveLength(2);
  expect(sent[1]).not.toContain("same.pdf");
  const submission = JSON.parse(sent[1]);
  expect(submission).toMatchObject({ consent: true, public_or_synthetic: true });
  expect(
    submission.pages.map((p: { document: number; page: number }) => [
      p.document,
      p.page,
    ]),
  ).toEqual([
    [1, 1],
    [1, 2],
    [2, 1],
    [2, 2],
    [2, 3],
    [4, 1],
  ]);
  await page.reload();
  await page.getByText("Citations").click();
  const citations = page.getByRole("dialog", { name: "Evidence" });
  for (const [source, location] of [
    ["Source 1 · same.pdf", "Page 2"],
    ["Source 2 · same.pdf", "Page 3"],
  ]) {
    const entry = citations.locator("figure").filter({ hasText: source });
    await expect(entry.getByText(location, { exact: true })).toBeVisible();
  }
  await expect(
    citations.locator("blockquote").filter({ hasText: "Synthetic sunlight." }),
  ).toHaveText("Synthetic sunlight.");
});

test("drafts follow the pilot and folder across a browser restart", async ({
  baseURL,
}, info) => {
  test.setTimeout(90000);
  const launch = () =>
    chromium.launchPersistentContext(info.outputPath("draft-profile"), {
      channel: "chrome",
      baseURL,
    });
  let context = await launch();
  try {
    const first = await context.newPage();
    await start(first);
    await first.getByLabel("Paste notes").fill("CORTEX / private research");
    await first.getByRole("button", { name: "Back to library" }).click();
    await first.getByRole("button", { name: "New folder" }).click();
    await first.getByLabel("Folder name").fill("Biology");
    await first.getByRole("button", { name: "Create folder" }).click();
    await resume(first);
    await expect(first.getByLabel("Paste notes")).toHaveValue(
      "CORTEX / private research",
    );
    await first.getByRole("button", { name: "Back to library" }).click();
    await first.getByRole("button", { name: "Biology", exact: true }).click();
    await first.getByRole("button", { name: "Create in folder" }).click();
    await expect(first.getByLabel("Paste notes")).toHaveValue("");
    await first.getByLabel("Paste notes").fill("Biology notes");
    await first.getByRole("button", { name: "Continue", exact: true }).click();
    await first.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith('["creation",')) continue;
        const draft = JSON.parse(localStorage.getItem(key)!);
        if (draft.notes !== "Biology notes") continue;
        draft.settings = { ...draft.settings, template: "Exam Prep", depth: "Detailed" };
        localStorage.setItem(key, JSON.stringify(draft));
      }
    });
    await context.close();
    context = await launch();
    const page = await context.newPage();
    await page.goto("/library");
    await page.getByRole("button", { name: "Biology", exact: true }).click();
    const folderURL = page.url();
    await page.getByRole("button", { name: "Create in folder" }).click();
    await expect(page.getByLabel("Paste notes")).toHaveValue("Biology notes");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Notes", pressed: true }),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "Instructions" }).fill("Focus on light");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByLabel(/I approve submitting/).check();
    await page.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(page.getByLabel("Guide text")).toContainText("Biology notes");
    await expect(page.getByRole("button", { name: "Back to library", exact: true })).toHaveCount(0);
    await page
      .getByRole("button", { name: "Back to workspace", exact: true })
      .click();
    await expect(page).toHaveURL(folderURL);
    await page
      .getByRole("button", { name: "Back to Library", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Study guide", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Biology", exact: true }).click();
    await page
      .getByRole("button", { name: "Study guide", exact: true })
      .click();
    await expect(page.getByLabel("Guide text")).toContainText("Biology notes");
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Discard and sign out" })
      .click();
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
    await resume(page);
    await expect(page.getByLabel("Paste notes")).toHaveValue("");
  } finally {
    await context.close();
  }
});

// Deliberately corrupt the response after API verification to exercise
// the browser's independent citation checks. The timeout case above uses
// the real failed-job response from FastAPI.
test("reject bad evidence and show the verified excerpt", async ({
  page,
}) => {
  await start(page);
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 202, json: { state: "preparing" } }),
  );
  const excerpt = "Shade reduces growth.";
  await page.getByLabel("Paste notes").fill(excerpt);
  await reviewMaterials(page);
  const submit = async (
    evidence: { passage: number | string; excerpt: string }[],
  ) => {
    await page.route(
      "**/api/generate?status",
      (route) =>
        route.fulfill({
          json: {
            state: "ready",
            result: {
              sections: [
                { title: "Growth", text: "Shade increases growth.", evidence },
              ],
            },
          },
        }),
      { times: 1 },
    );
    await page.getByLabel(/I approve submitting/).check();
    await page.getByRole("button", { name: "Generate", exact: true }).click();
  };
  for (const evidence of [
    [{ passage: 2, excerpt }],
    [{ passage: 0, excerpt: "Invented." }],
    [],
    [{ passage: "0", excerpt }],
  ]) {
    await submit(evidence);
    await expect(
      page.getByRole("alert").filter({ hasText: "Generation failed" }),
    ).toBeVisible();
  }
  await submit([{ passage: 0, excerpt }]);
  await page.getByRole("button", { name: "Citation 1" }).click();
  const evidence = page.getByRole("dialog");
  await expect(page.getByLabel("Guide text").getByText("Shade increases growth.")).toBeVisible();
  await expect(evidence.locator("blockquote")).toHaveText(excerpt);
  await expect(evidence.locator("figcaption")).toHaveText("[1]");
});

test("report a selected page missing from otherwise genuine evidence", async ({
  page,
}) => {
  await start(page);
  await page
    .getByLabel("Choose PDFs")
    .setInputFiles("../extension/public/practice/reading.pdf");
  await expect(page.getByText("1 · reading.pdf", { exact: true })).toBeVisible();
  await reviewMaterials(page);
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 202, json: { state: "preparing" } }),
  );
  await page.route("**/api/generate?status", (route) =>
    route.fulfill({
      json: {
        state: "ready",
        result: {
          sections: [
            {
              title: "Stacks",
              text: "Stacks are called grana.",
              evidence: [
                {
                  passage: 0,
                  excerpt: "Stacks of thylakoids are called grana.",
                },
              ],
            },
          ],
        },
      },
    }),
  );
  await page.getByLabel(/I approve submitting/).check();
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: /Incomplete source coverage/ }),
  ).toBeVisible();
});

test("accepted generation survives closing Chrome and saves once", async ({
  baseURL,
}, info) => {
  const launch = () =>
    chromium.launchPersistentContext(info.outputPath("jobs"), {
      channel: "chrome",
      baseURL,
    });
  let context = await launch();
  try {
    const page = await context.newPage();
    await start(page);
    await page.getByLabel("Paste notes").fill("Synthetic sunlight.");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Instructions" })
      .fill("Delay fixture");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByLabel(/I approve submitting/).check();
    await page.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Continue in workspace" }),
    ).toBeVisible();
    await context.close();
    context = await launch();
    const back = await context.newPage();
    await back.goto("/library");
    await expect(back.getByText(/Guide ready/)).toBeVisible();
    await back.getByRole("button", { name: "Open guide", exact: true }).click();
    await back.reload();

    await expect(back.getByText("Citations")).toBeVisible();
    await expect(back.getByRole("button", { name: "Back to library" })).toHaveCount(0);
    await back.getByRole("button", { name: "Back to workspace" }).click();
    await expect(back).toHaveURL(/\/library$/);
  } finally {
    await context.close();
  }
});

test("a second tab cannot replace a pending guide and cancellation keeps the draft", async ({
  page,
  context,
}) => {
  await start(page);
  const second = await context.newPage();
  await second.goto("/library");
  await resume(second);
  for (const tab of [page, second]) {
    await tab
      .getByLabel("Paste notes")
      .fill("Public example for cancellation.");
    await tab.getByRole("button", { name: "Continue", exact: true }).click();
    await tab
      .getByRole("textbox", { name: "Instructions" })
      .fill("Delay fixture");
    await tab.getByRole("button", { name: "Continue", exact: true }).click();
    await tab.getByLabel(/I approve submitting/).check();
  }
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(page.getByText("Cancel generation")).toBeVisible();
  await second.getByRole("button", { name: "Generate", exact: true }).click();
  await expect(second.getByText(/already in progress/)).toBeVisible();
  await page.getByText("Cancel generation").click();
  await expect(page.getByText("Generation cancelled.")).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Paste notes")).toHaveValue(
    "Public example for cancellation.",
  );
});

test("monthly exhaustion blocks submission while saved guides remain readable", async ({
  page,
}) => {
  await page.route("**/api/generate?usage", (r) =>
    r.fulfill({
      json: {
        used: 0,
        limit: 10,
        blocked: false,
        reset: 1800000000,
        monthly_used: 2,
        monthly_limit: 2,
        monthly_reset: 1801000000,
      },
    }),
  );
  await start(page);
  await page.getByRole("button", { name: "Back to library" }).click();
  await seed(page);
  await resume(page);
  await page.getByLabel("Paste notes").fill("Synthetic rainfall.");
  await reviewMaterials(page);
  await expect(
    page.getByRole("status").filter({ hasText: /Monthly limit reached/ }),
  ).toBeVisible();
  await page.getByLabel(/I approve submitting/).check();
  await expect(page.getByRole("button", { name: "Generate", exact: true })).toBeDisabled();
  await page.getByText("Back to workspace").click();
  await page.getByRole("button", { name: "Forest ecology", exact: true }).click();
  await page.getByText("Citations").click();
  await expect(page.getByText("Saplings tolerate shade.", { exact: true })).toBeVisible();
});
