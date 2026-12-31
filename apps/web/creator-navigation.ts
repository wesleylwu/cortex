import type { Page } from "@playwright/test";

export async function reviewMaterials(page: Page) {
  const next = page.getByRole("button", { name: "Continue", exact: true });
  await next.click();
  await next.click();
}
