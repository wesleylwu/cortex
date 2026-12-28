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
test("private outline resumes locally and reopens with evidence", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.postData()?.includes("private canopy")) sent.push(r.url());
  });
  await start(page);
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Paste notes").fill("x".repeat(60001));
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Paste notes").fill("A private canopy survey.");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Instructions" })
    .fill("Compare trees");
  await page.reload();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Instructions" })).toHaveValue(
    "Compare trees",
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByText("Save offline outline").click();
  await expect(page.getByText("Citations")).toBeVisible();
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
  const first = page.getByLabel("1 · same.pdf · Page 1");
  await expect(page.getByText("Expected a readable PDF.")).toBeVisible();
  await first.uncheck();
  await page.getByLabel("Paste notes").fill("Synthetic sunlight.");
  await page.reload();
  await page.getByLabel("Reconnect 1").setInputFiles(files[0]);
  await expect(first).toBeVisible();
  await page.getByLabel("Reconnect 2").setInputFiles(files[1]);
  await expect(first).not.toBeChecked();
  await expect(page.getByText(/Reconnect 3/)).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Generation mode").selectOption("ai");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText(/approximately .* text tokens/)).toBeVisible();
  await expect(page.getByText(/Google may retain and review/)).toBeVisible();
  await page.getByText("Exact request to Cortex").click();
  await expect(page.getByText(/"public_or_synthetic":/)).toBeVisible();
  const approve = page.getByLabel(/I confirm/);
  const submit = page.getByText("Generate with Gemini");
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
  expect(sent[1]).not.toMatch(/same.pdf|Thylakoids are/);
  expect(
    JSON.parse(sent[1]).pages.map((p: { document: number; page: number }) => [
      p.document,
      p.page,
    ]),
  ).toEqual([
    [1, 2],
    [2, 1],
    [2, 2],
    [2, 3],
    [4, 1],
  ]);
  await page.reload();
  await expect(page.getByText(/1 · same.pdf .*Page 2/)).toBeVisible();
  await expect(page.getByText(/2 · same.pdf .*Page 3/)).toBeVisible();
  await expect(
    page.getByText("Synthetic sunlight.", { exact: true }),
  ).toBeVisible();
});

test("drafts follow the pilot and course across a browser restart", async ({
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
    await first.getByRole("button", { name: "Continue", exact: true }).click();
    await first.getByRole("button", { name: "Continue", exact: true }).click();
    await first.getByText("Save offline outline").click();
    await expect(first.getByText(/CORTEX \/ private research/)).toHaveCount(2);
    await first.getByText("Back to library").click();
    await first.getByText("New course").click();
    await first.getByLabel("Course name").fill("BIO");
    await first.getByLabel("Academic term").fill("Fall");
    await first.getByText("Save course").click();
    await first.getByRole("button", { name: "Create study guide" }).click();
    await expect(first.getByLabel("Paste notes")).toHaveValue(
      "CORTEX / private research",
    );
    await first
      .getByRole("combobox", { name: "Course", exact: true })
      .selectOption({ label: "BIO · Fall" });
    await expect(first.getByLabel("Paste notes")).toHaveValue("");
    await first.getByLabel("Paste notes").fill("Biology notes");
    await first.getByRole("button", { name: "Continue", exact: true }).click();
    await first.getByRole("button", { name: "Exam Prep" }).click();
    await context.close();
    context = await launch();
    const page = await context.newPage();
    await page.goto("/library");
    await resume(page);
    await page
      .getByRole("combobox", { name: "Course", exact: true })
      .selectOption({ label: "BIO · Fall" });
    await expect(page.getByLabel("Paste notes")).toHaveValue("Biology notes");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Detailed", pressed: true }),
    ).toBeVisible();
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
test("reject bad evidence and flag a real quote contradicting the claim", async ({
  page,
}) => {
  await start(page);
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 202, json: { state: "preparing" } }),
  );
  const excerpt = "Shade reduces growth.";
  await page.getByLabel("Paste notes").fill(excerpt);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Generation mode").selectOption("ai");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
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
    await page.getByLabel(/I confirm/).check();
    await page.getByText("Generate with Gemini").click();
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
  await expect(evidence.getByText(/Shade increases growth/)).toBeVisible();
  await expect(evidence.getByText(excerpt)).toBeVisible();
  await expect(evidence.getByText(/Claim unverified/)).toBeVisible();
});

test("report a selected page missing from otherwise genuine evidence", async ({
  page,
}) => {
  await start(page);
  await page
    .getByLabel("Choose PDFs")
    .setInputFiles("../extension/public/practice/reading.pdf");
  await expect(page.getByLabel(/reading.pdf · Page 2/)).toBeChecked();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Generation mode").selectOption("ai");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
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
  await page.getByLabel(/I confirm/).check();
  await page.getByText("Generate with Gemini").click();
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
    await page.getByLabel("Generation mode").selectOption("ai");
    await page
      .getByRole("textbox", { name: "Instructions" })
      .fill("Delay fixture");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByLabel(/I confirm/).check();
    await page.getByText("Generate with Gemini").click();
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
    await tab.getByLabel("Generation mode").selectOption("ai");
    await tab
      .getByRole("textbox", { name: "Instructions" })
      .fill("Delay fixture");
    await tab.getByRole("button", { name: "Continue", exact: true }).click();
    await tab.getByLabel(/I confirm/).check();
  }
  await page.getByText("Generate with Gemini").click();
  await expect(page.getByText("Cancel generation")).toBeVisible();
  await second.getByText("Generate with Gemini").click();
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
  await page.getByLabel("Paste notes").fill("Fictional sunlight.");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByText("Save offline outline").click();
  await page.getByText("Back to library").click();
  await page.getByRole("button", { name: "Create study guide" }).click();
  await page.getByLabel("Paste notes").fill("Synthetic rainfall.");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Generation mode").selectOption("ai");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /Monthly limit reached/ }),
  ).toBeVisible();
  await page.getByLabel(/I confirm/).check();
  await expect(page.getByText("Generate with Gemini")).toBeDisabled();
  await page.getByText("Back to workspace").click();
  await page.getByRole("button", { name: "Study guide", exact: true }).click();
  await expect(
    page.getByText("Fictional sunlight.", { exact: true }).first(),
  ).toBeVisible();
});
