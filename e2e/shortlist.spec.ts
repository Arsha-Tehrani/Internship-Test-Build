import { expect } from "@playwright/test";
import { answer, box, expectSaved, money, open, percent, property, refresh, saveToShortlist, score, shortlistButton, test } from "./helpers";

type Page = Parameters<typeof open>[0];
const compareBox = (page: Page, id: string) => page.getByRole("checkbox", { name: `Compare ${property(id).address}` });
const compareLink = (page: Page) => page.getByRole("link", { name: /^Compare \d houses$/ });
const table = (page: Page) => page.getByRole("table", { name: /^Compare/ });

test("save 3, refresh, compare, remove, refresh", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P010", "P026"]);
  await open(page, "/shortlist");
  await refresh(page);
  await expect(page.getByRole("heading", { name: "3 saved houses" })).toBeVisible();
  await compareLink(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Compare 3 houses" })).toBeVisible();
  await expect(table(page).getByRole("columnheader")).toHaveCount(3);

  const houses = ["P021", "P026", "P010"].map(answer);
  const cells = (name: string | RegExp) => table(page).getByRole("row", { name }).getByRole("cell");
  const option = (name: string) => page.getByRole("radiogroup", { name: "Compare as" }).getByRole("radio", { name });

  await option("Flip").click();
  await expect(cells(/^Qualification/)).toContainText(["Qualifies both ways", "Below minimum", "Below minimum"]);
  await expect(cells(/^Strategy recommendation/)).toContainText(["Both competitive", "Below minimum", "Below minimum"]);
  await expect(cells(/^Asking price/)).toContainText(houses.map((h) => money(property(h.id).list_price)));
  await expect(cells(/^Assumed purchase price/)).toContainText(houses.map((h) => money(property(h.id).list_price)));
  await expect(cells(/^Est. profit/)).toContainText(houses.map((h) => money(h.flipProfit)));
  await expect(cells(/^Return/)).toContainText(houses.map((h) => percent(h.flipReturn)));
  await expect(cells(/^Cash needed/)).toContainText(houses.map((h) => money(h.flipCashIn)));
  await expect(cells(/^Maximum purchase price/)).toContainText(houses.map((h) => money(Math.floor(h.maxOfferFlip))));
  await expect(cells(/^Flip score/)).toContainText(houses.map((h) => score(h.flipScore)));
  await expect(cells(/^House score/)).toContainText(houses.map((h) => score(h.houseScore)));
  await expect(cells(/^Repairs/)).toContainText(houses.map((h) => money(property(h.id).repair_estimate)));
  await expect(cells(/^Days listed/)).toContainText(houses.map((h) => String(property(h.id).days_listed)));
  await expect(cells(/^To verify/).first()).toContainText("Unusually high flip return");
  // The best one is marked in words, and only once in a row.
  await expect(cells(/^Est. profit/).filter({ hasText: "Highest" })).toContainText([money(Math.max(...houses.map((h) => h.flipProfit)))]);
  await expect(cells(/^Cash needed/).filter({ hasText: "Lowest" })).toContainText([money(Math.min(...houses.map((h) => h.flipCashIn)))]);

  await option("Rental").click();
  await expect(cells(/^Est. profit a year/)).toContainText(houses.map((h) => money(h.rentalProfit)));
  await expect(cells(/^Return a year/)).toContainText(houses.map((h) => percent(h.rentalReturn)));
  await expect(cells(/^Cash needed/)).toContainText(houses.map((h) => money(h.rentalCashIn)));
  await expect(cells(/^Rental score/)).toContainText(houses.map((h) => score(h.rentalScore)));
  await expect(cells(/^Years to break even/)).toContainText(houses.map((h) => `${h.breakEvenYears?.toFixed(1)} years`));

  await page.getByRole("link", { name: "Shortlist", exact: true }).first().click();
  await page.getByRole("button", { name: `Remove ${property("P026").address}` }).click();
  await expect(page.getByRole("heading", { name: "2 saved houses" })).toBeVisible();
  await expectSaved(page);
  await refresh(page);
  await expect(page.getByRole("heading", { name: "2 saved houses" })).toBeVisible();
  await expect(page.getByRole("link", { name: property("P026").address })).toHaveCount(0);
  await compareLink(page).click();
  await expect(table(page).getByRole("columnheader")).toHaveCount(2);
});

test("Compare reflects only applied edits and restores the listing after reset", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023"]);
  await compareLink(page).click();
  const repairs = table(page).getByRole("row", { name: /^Repairs/ }).getByRole("cell");
  const profits = table(page).getByRole("row", { name: /^Est. profit/ }).getByRole("cell");
  const original = property("P021").repair_estimate;
  const profit = answer("P021").flipProfit;
  const check = async (increase: number) => {
    await expect(repairs).toContainText([money(property("P023").repair_estimate), money(original + increase)]);
    await expect(profits).toContainText([money(answer("P023").flipProfit), money(profit - increase)]);
  };
  await check(0);
  for (const action of ["Discard changes", "Apply changes", "Reset property"]) {
    await table(page).getByRole("link", { name: property("P021").address }).click();
    await page.getByRole("tab", { name: "Assumptions" }).click();
    if (action === "Reset property") await page.getByRole("button", { name: action }).click();
    else await box(page, "Repairs").fill(String(original + 5000));
    await page.getByRole("button", { name: action === "Discard changes" ? action : "Apply changes" }).click();
    if (action !== "Discard changes") await expectSaved(page);
    await page.getByRole("link", { name: "Compare", exact: true }).click();
    await check(action === "Apply changes" ? 5000 : 0);
  }
  await refresh(page);
  await check(0);
});

test("the button to compare appears with the second saved house", async ({ page }) => {
  await open(page, "/");
  await shortlistButton(page, "P021").click();
  await expect(shortlistButton(page, "P021")).toHaveAttribute("aria-pressed", "true");
  await expect(compareLink(page)).toHaveCount(0);
  await shortlistButton(page, "P023").click();
  await compareLink(page).click();
  await expect(table(page).getByRole("columnheader")).toHaveText([/Ash Dr/, /Mesquite Dr/]);
  await refresh(page);
  await expect(table(page).getByRole("columnheader")).toHaveCount(2);
});

test("with more than 3 saved it asks her to pick", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023", "P004", "P029"]);
  await page.getByRole("link", { name: "Pick 3 of 4 to compare" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Shortlist" })).toBeVisible();
});

test("a 4th house can't be compared until another is unticked", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023", "P004", "P029"]);
  await open(page, "/shortlist");
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await compareBox(page, "P029").click();
  await expect(compareBox(page, "P029")).not.toBeChecked();
  await expect(page.getByRole("alert").filter({ hasText: "only compare 3 at a time" })).toBeVisible();
  await compareBox(page, "P021").click();
  await compareBox(page, "P029").click();
  await expect(compareBox(page, "P029")).toBeChecked();
  await compareLink(page).click();
  await expect(table(page).getByRole("columnheader")).toHaveText([/Ash Dr/, /Walnut Dr/, /Birch Ave/]);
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

test("an empty shortlist, one house, and nothing to compare say what to do next", async ({ page }) => {
  await open(page, "/compare");
  await expect(page.getByRole("heading", { name: "Pick two houses to compare" })).toBeVisible();
  await open(page, "/shortlist");
  await expect(page.getByRole("heading", { name: "No houses saved yet" })).toBeVisible();
  await page.getByRole("link", { name: "See all deals" }).click();
  await shortlistButton(page, "P021").click();
  await expectSaved(page);
  await page.getByRole("link", { name: "Shortlist", exact: true }).click();
  await expect(page.getByText("You need one more saved house to compare.")).toBeVisible();
});
