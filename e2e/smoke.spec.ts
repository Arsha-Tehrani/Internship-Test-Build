import { expect } from "@playwright/test";
import { allHouses, belowLine, idsIn, open, test } from "./helpers";

test("the home page shows all 30 houses", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(belowLine(page)).not.toHaveAttribute("open");
  await belowLine(page).locator("summary").click();
  await expect(belowLine(page)).toHaveAttribute("open");
  // The closed group slides open, so its houses arrive a moment after the click.
  await expect.poll(async () => (await idsIn(page)).sort()).toEqual(allHouses.map(({ id }) => id).sort());
  await expect(page.getByRole("button", { name: /^Shortlist / })).toHaveCount(30);
});
