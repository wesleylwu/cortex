import type { Page } from "@playwright/test";

export async function reviewMaterials(page: Page, gemini = false) {
  const next = page.getByRole("button", { name: "Continue", exact: true });
  await next.click();
  if (gemini) await page.getByLabel("Generation mode").selectOption("ai");
  await next.click();
}
