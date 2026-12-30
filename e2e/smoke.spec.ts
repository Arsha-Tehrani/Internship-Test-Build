import { expect } from "@playwright/test";
import { test } from "./helpers";

test("the home page shows all 30 houses", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Shortlist / })).toHaveCount(30);
});
