import pilots from "./pilot-fixture.json";
import { test, expect } from "@playwright/test";

test("only the invited bearer can read their own account", async ({
  request,
}) => {
  for (const [token, status] of [
    ["invalid", 401],
    ["guest", 403],
    ["ben", 200],
  ] as const) {
    const response = await request.get("/api/account?id=" + pilots.ada, {
      headers: { authorization: "Bearer " + token },
    });
    expect(response.status()).toBe(status);
    if (status === 200)
      expect(await response.json()).toEqual({
        id: pilots.ben,
        email: "ben@example.org",
        profile: null,
      });
  }
});

test("Google sign-in saves optional setup across reloads and sign-out clears the workspace", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/account$/);
  await page.getByText("Continue with Google").click({ timeout: 5000 });
  await page.getByLabel("Preferred name").fill("Ada");
  await page.getByLabel("School").fill("North College");
  await page.getByLabel("Academic term").fill("Fall");
  await page.getByText("Save and continue").click();
  await expect(page.getByText("Welcome back, Ada")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Welcome back, Ada")).toBeVisible();
  await expect(page.getByText("Graph algorithms")).toHaveCount(0);
  const otherTab = await page.context().newPage();
  await otherTab.goto("/account");
  await otherTab.getByText("Settings", { exact: true }).click();
  await expect(otherTab.getByLabel("School")).toHaveValue("North College");
  await expect(otherTab.getByLabel("Academic term")).toHaveValue("Fall");
  await page.getByLabel("Account menu").click();
  await page.getByText("Sign out").click();
  const discard = page.getByText("Discard and sign out");
  await discard.or(page.getByText("Continue with Google")).waitFor();
  if (await discard.isVisible()) await discard.click();
  await expect(otherTab.getByText("Continue with Google")).toBeVisible();
  await otherTab.close();
  await expect(page.getByText("Continue with Google")).toBeVisible();
  await expect(page.getByText("North College · Fall")).toHaveCount(0);

  await requestLink(page, "ben");
  await expect(page).toHaveTitle("Cortex · Account");
  await page.getByText("Skip setup").click();
  await expect(page.getByText("Welcome back")).toBeVisible();
  await expect(page.getByText("ben@example.org")).toBeVisible();
  await expect(page.getByText(/North College|ada@example.org/)).toHaveCount(0);
});

async function requestLink(page: import("@playwright/test").Page, id: string) {
  await page
    .getByLabel("Email address", { exact: true })
    .fill(id + "@example.org", { timeout: 4000 });
  await page.getByText("Send magic link").click();
  await expect(page.getByText(/Check your email/)).toBeVisible();
  const mail = await page.request.get("http://127.0.0.1:3182/inbox", {
    params: { email: id + "@example.org" },
  });
  await page.goto(await mail.json());
}

test("expired links allow retry and an uninvited identity cannot start setup", async ({
  page,
}) => {
  await page.goto("/account#error=access_denied&error_code=otp_expired");
  await expect(page.getByText(/link expired/)).toBeVisible();
  await requestLink(page, "guest");
  await expect(page.getByText(/not invited/)).toBeVisible();
  await expect(page.getByText("Continue with Google")).toBeVisible();
  await expect(page.getByText("Skip setup")).toHaveCount(0);
});

test("deleting a pilot account requires confirmation and leaves other students intact", async ({
  page,
  request,
}) => {
  await page.goto("/account");
  await requestLink(page, "lee");
  await page.getByText("Skip setup").click();
  await page.getByText("Settings", { exact: true }).click();
  await page
    .getByRole("tab", { name: "Data & privacy" })
    .click({ timeout: 3000 });
  await page.getByText("Delete account").click({ timeout: 5000 });
  await page.getByText("Cancel").click();
  await expect(
    page.getByRole("dialog").getByText("lee@example.org"),
  ).toBeVisible();
  await page.getByText("Delete account").click();
  await page.getByText("Delete permanently").click();
  await expect(page.getByText("Continue with Google")).toBeVisible();
  const read = (id: string) =>
    request.get("/api/account", { headers: { authorization: "Bearer " + id } });
  expect((await read("lee")).status()).toBe(401);
  expect((await read("ada")).status()).toBe(200);
});
