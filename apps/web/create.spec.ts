import { test, expect, type Page } from "@playwright/test";

async function start(page: Page) {
  await page.goto("/account");
  await page.getByText("Continue with Google").click();
  await resume(page);
}
async function resume(page: Page) {
  await page.getByText("Open library").click();
  await page
    .getByRole("button", { name: "Create study guide" })
    .click({ timeout: 4000 });
}
test("private outline resumes locally and reopens with evidence", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.postData()?.includes("private canopy")) sent.push(r.url());
  });
  await start(page);
  await expect(page.getByText("Save offline outline")).toBeDisabled();
  await page.getByLabel("Paste notes").fill("x".repeat(60001));
  await expect(page.getByText("Save offline outline")).toBeDisabled();
  await page.getByLabel("Paste notes").fill("A private canopy survey.");
  await page
    .getByRole("textbox", { name: "Instructions" })
    .fill("Compare trees");
  await page.reload();
  await resume(page);
  await expect(page.getByRole("textbox", { name: "Instructions" })).toHaveValue(
    "Compare trees",
  );
  await page.getByText("Save offline outline").click();
  await expect(page.getByText("Citations")).toBeVisible();
  expect(sent).toEqual([]);
});

import { readFileSync } from "node:fs";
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
    .setInputFiles([...files, pdf(Buffer.from("broken"))], { timeout: 3000 });
  const first = page.getByLabel("1 · same.pdf · Page 1");
  await expect(page.getByText("Expected a readable PDF.")).toBeVisible();
  await first.uncheck();
  await page.getByLabel("Paste notes").fill("Synthetic sunlight.");
  await page.reload();
  await resume(page);
  await page.getByLabel("Reconnect 1").setInputFiles(files[0]);
  await expect(first).toBeVisible();
  await page.getByLabel("Reconnect 2").setInputFiles(files[1]);
  await expect(first).not.toBeChecked();
  await expect(page.getByText(/Reconnect 3/)).toBeVisible();
  await page.getByLabel("Generation mode").selectOption("ai");
  const approve = page.getByLabel(/I confirm/);
  const submit = page.getByText("Generate with Gemini");
  await approve.check();
  await expect(submit).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Instructions" })
    .fill("Simulate provider timeout");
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
  await page
    .getByRole("textbox", { name: "Instructions" })
    .fill("Focus on light");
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
  await page.getByText("Open library").click();
  await page.getByRole("button", { name: "Study guide", exact: true }).click();
  await expect(page.getByText(/1 · same.pdf .*Page 2/)).toBeVisible();
  await expect(page.getByText(/2 · same.pdf .*Page 3/)).toBeVisible();
  await expect(
    page.getByText("Synthetic sunlight.", { exact: true }),
  ).toBeVisible();
});
