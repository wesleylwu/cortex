import { reviewMaterials } from "./creator-navigation";
import { execFileSync } from "node:child_process";
import { chromium, expect, test } from "@playwright/test";
import { resolve } from "node:path";

test("Canvas selection stays local through review and quick creation", async ({
  baseURL,
}) => {
  test.setTimeout(90000);
  execFileSync("../extension/node_modules/.bin/wxt", ["build"], {
    cwd: "../extension",
    env: { ...process.env, WXT_FIXTURE: "1" },
  });
  const dir = resolve("../extension/.output/fixture/chrome-mv3");
  const context = await chromium.launchPersistentContext("", {
    headless: true,
    channel: "chromium",
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  });
  try {
    context.setDefaultTimeout(9000);
    const worker =
      context.serviceWorkers()[0] ??
      (await context.waitForEvent("serviceworker"));
    const site = await context.newPage();
    const canvas = await context.newPage();
    const panel = await context.newPage();
    const submissions: string[] = [];
    let disclosed = false;
    context.on("console", (message) => {
      if (message.text().includes("canopy")) disclosed = true;
    });
    context.on("request", (r) => {
      if (r.url().includes("canopy")) disclosed = true;
      if (r.postData()?.includes("canopy")) {
        submissions.push(r.method());
        if (r.url() !== baseURL + "/api/generate") disclosed = true;
      }
    });
    await canvas.route("**/*", (r) =>
      r.request().url().endsWith("/modules")
        ? r.fulfill({
            contentType: "text/html",
            body: '<main><div class="context_module"><h2>Week 1</h2><li><a href="/courses/42/pages/notes">Lecture</a></li></div></main>',
          })
        : r.fulfill({
            json: {
              body: "<p>The canopy shelters birds.</p><img src='tree.png'>",
            },
          }),
    );
    await canvas.goto("https://elearn.ucr.edu/courses/42/modules");
    await expect(canvas.getByRole("button", { name: "Study with Cortex" })).toHaveCSS(
      "cursor",
      "pointer",
    );
    await canvas.getByText("Study with Cortex").click();
    await canvas.bringToFront();
    await panel.goto(
      "chrome-extension://" + new URL(worker.url()).host + "/sidepanel.html",
    );
    await canvas.getByLabel("Select Lecture").check();
    await panel.getByLabel("Study instructions").fill("Compare trees");
    await panel.getByText("Extract content").click();
    const connect = panel.getByText("Connect account", { exact: true });
    await expect(connect).toBeVisible();
    await expect(connect).toHaveCSS("cursor", "pointer");
    await site.route("http://127.0.0.1:3182/account", (r) =>
      r.fulfill({ contentType: "text/html", body: "Wrong port" }),
    );
    await site.goto("http://127.0.0.1:3182/account");
    await connect.click();
    await expect(panel.getByRole("alert")).toBeVisible();
    await site.bringToFront();
    await expect(connect).toBeHidden();
    await site.goto(baseURL + "/library");
    await site.getByText("Continue with Google").click();
    await site.getByLabel("Account menu").waitFor();
    await canvas.bringToFront();
    await connect.click();
    await expect(panel.getByText(/ada@example.org/)).toBeVisible();
    const proceed = panel.getByText("Continue on Cortex");
    for (const status of [401, 200]) {
      await site.route(
        "**/api/account",
        (route) =>
          route.fulfill({
            status,
            json: { id: "wrong", email: "ben@example.org" },
          }),
        { times: 1 },
      );
      await proceed.click();
      await expect(panel.getByRole("alert")).toBeVisible();
      await expect(site.getByText(/canopy/)).toHaveCount(0);
    }
    await proceed.click();
    await expect(site.getByText("The canopy shelters birds.")).toBeVisible();
    await site.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(
      site.getByRole("textbox", { name: "Instructions" }),
    ).toHaveValue("Compare trees");
    await site.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(site.getByRole("button", { name: "Generate", exact: true })).toBeDisabled();
    await site.getByLabel(/Accept omissions/).check();
    await site.getByRole("button", { name: "Back", exact: true }).click();
    await site.getByRole("button", { name: "Back", exact: true }).click();
    await site.getByLabel("Paste notes").fill("More trees");
    await reviewMaterials(site);
    await expect(site.getByLabel(/Accept omissions/)).not.toBeChecked();
    await site.getByLabel(/Accept omissions/).check();
    await site.getByLabel(/I approve submitting/).check();
    await site.getByRole("button", { name: "Back", exact: true }).click();
    await site
      .getByRole("textbox", { name: "Instructions" })
      .fill("Delay fixture");
    await site.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(site.getByLabel(/I approve submitting/)).not.toBeChecked();
    await expect(site.getByRole("button", { name: "Generate", exact: true })).toBeDisabled();
    expect(submissions).toEqual([]);
    await site.getByLabel(/Accept omissions/).check();
    await site.getByLabel(/I approve submitting/).check();
    await site.getByRole("button", { name: "Generate", exact: true }).click();
    await site.getByText("Cancel generation").click();
    await expect(site.getByText("Generation cancelled.")).toBeVisible();
    await site.getByRole("button", { name: "Back", exact: true }).click();
    await site.getByRole("button", { name: "Back", exact: true }).click();
    await site.getByLabel("Guide title").fill("Edited selection");
    await site.getByRole("button", { name: "Continue", exact: true }).click();
    await site
      .getByRole("textbox", { name: "Instructions" })
      .fill("Focus on light");
    await site.getByRole("button", { name: "Continue", exact: true }).click();
    await site.getByLabel(/Accept omissions/).check();
    await site.getByLabel(/I approve submitting/).check();
    await site.getByRole("button", { name: "Generate", exact: true }).click();
    await expect(site.getByText("Citations")).toBeVisible();
    await expect(
      site.getByRole("heading", { name: "Edited selection" }),
    ).toBeVisible();
    await site.reload();
    await expect(
      site.getByRole("heading", { name: "Edited selection" }),
    ).toBeVisible();
    await site.getByText("Citations").click();
    await expect(site.locator("blockquote").first()).toContainText(
      "The canopy shelters birds.",
    );
    await site.keyboard.press("Escape");
    await site.getByText("Back to workspace").click();
    await canvas.bringToFront();
    await connect.click();
    const quick = panel.getByText("Create offline outline");
    await expect(quick).toBeDisabled();
    await expect(quick).toHaveCSS("cursor", "not-allowed");
    await panel.getByLabel(/Accept omissions/).check();
    await expect(quick).toHaveCSS("cursor", "pointer");
    await quick.click();
    await expect(site.getByText("Citations")).toBeVisible();
    await site.reload();
    await expect(
      site.getByRole("heading", { name: "UCR · 42 study guide" }),
    ).toBeVisible();
    await site.getByText("Citations").click();
    await expect(site.locator("blockquote").first()).toContainText(
      "The canopy shelters birds.",
    );
    expect(submissions).toEqual(["POST", "POST"]);
    expect(disclosed).toBe(false);
    await expect(site.getByRole("dialog", { name: "Evidence" }).locator("figcaption")).toHaveText(
      "[1]",
    );
  } finally {
    await context.close();
  }
});
