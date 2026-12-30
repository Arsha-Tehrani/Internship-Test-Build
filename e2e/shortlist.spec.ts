import { expect, test } from "@playwright/test";
import { answer, expectSaved, money, open, percent, property, refresh, saveToShortlist, score, shortlistButton } from "./helpers";

const compareBox = (page: Parameters<typeof open>[0], id: string) => page.getByRole("checkbox", { name: `Compare ${property(id).address}` });

test("save 3, refresh, compare, remove, refresh", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P010", "P026"]);
  await open(page, "/shortlist");
  await refresh(page);
  await expect(page.getByRole("heading", { name: "3 saved houses" })).toBeVisible();
  const table = page.getByRole("table", { name: "Compare" });
  await expect(table.getByRole("columnheader")).toHaveCount(3);

  const houses = ["P021", "P026", "P010"].map(answer);
  const cells = (name: string | RegExp) => table.getByRole("row", { name }).getByRole("cell");
  await expect(cells(/^Flip: Profit/)).toContainText(houses.map((h) => money(h.flipProfit)));
  await expect(cells(/^Flip: Return/)).toContainText(houses.map((h) => percent(h.flipReturn)));
  await expect(cells(/^Flip: Score/)).toContainText(houses.map((h) => score(h.flipScore)));
  await expect(cells(/^Flip: Cash needed/)).toContainText(houses.map((h) => money(h.flipCashIn)));
  await expect(cells(/^Rental: Profit/)).toContainText(houses.map((h) => money(h.rentalProfit)));
  await expect(cells(/^Rental: Return/)).toContainText(houses.map((h) => percent(h.rentalReturn)));
  await expect(cells(/^Rental: Score/)).toContainText(houses.map((h) => score(h.rentalScore)));
  await expect(cells(/^Rental: Cash needed/)).toContainText(houses.map((h) => money(h.rentalCashIn)));
  await expect(cells(/^House score/)).toContainText(houses.map((h) => score(h.houseScore)));
  await expect(cells("Years to break even")).toContainText(houses.map((h) => `${h.breakEvenYears?.toFixed(1)} years`));
  await expect(cells("Repairs")).toContainText(houses.map((h) => money(property(h.id).repair_estimate)));
  await expect(cells("Days listed")).toContainText(houses.map((h) => String(property(h.id).days_listed)));
  await expect(cells("Flags to verify").first()).toContainText("Flip looks too good");

  await page.getByRole("button", { name: `Remove ${property("P026").address}` }).click();
  await expect(page.getByRole("heading", { name: "2 saved houses" })).toBeVisible();
  await expect(table.getByRole("columnheader")).toHaveCount(2);
  await expectSaved(page);
  await refresh(page);
  await expect(page.getByRole("heading", { name: "2 saved houses" })).toBeVisible();
  await expect(page.getByRole("link", { name: property("P026").address })).toHaveCount(0);
});

test("a 4th house can't be compared until another is unticked", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023", "P004", "P029"]);
  await open(page, "/shortlist");
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await compareBox(page, "P029").click();
  await expect(compareBox(page, "P029")).not.toBeChecked();
  await expect(page.getByRole("alert").filter({ hasText: "only compare 3 at a time" })).toBeVisible();
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  await compareBox(page, "P021").click();
  await compareBox(page, "P029").click();
  await expect(compareBox(page, "P029")).toBeChecked();
  await expect(page.getByRole("columnheader")).toHaveText([/Ash Dr/, /Walnut Dr/, /Birch Ave/]);
});

test("a house can be saved and removed from its own page", async ({ page }) => {
  await open(page, "/house/P017");
  await shortlistButton(page, "P017").click();
  await expectSaved(page);
  await refresh(page);
  await expect(shortlistButton(page, "P017")).toHaveAttribute("aria-pressed", "true");
  await shortlistButton(page, "P017").click();
  await expectSaved(page);
  await refresh(page);
  await expect(shortlistButton(page, "P017")).toHaveAttribute("aria-pressed", "false");
});

test("an empty shortlist, and one house, say what to do next", async ({ page }) => {
  await open(page, "/shortlist");
  await expect(page.getByRole("heading", { name: "No houses saved yet" })).toBeVisible();
  await page.getByRole("link", { name: "See all deals" }).click();
  await shortlistButton(page, "P021").click();
  await expectSaved(page);
  await page.getByRole("link", { name: "Shortlist", exact: true }).click();
  await expect(page.getByText("You need one more saved house to compare.")).toBeVisible();
});
