import { expect } from "@playwright/test";
import { aboveLine, answer, answerKey, card, expectSaved, idsIn, isPending, money, open, openUnfolded, overview, pinned, property, rankedIds, refresh, saveToShortlist, score, test } from "./helpers";
import { DOWN_PORT, GAPS_PORT } from "./support/ports";

/** Two things the seed data and a healthy database never show. See support/local-db.ts. */

const BAD = ["P004", "P011", "P021", "P023", "P024"];

test.describe("when a listing has missing or impossible data", () => {
  test.use({ baseURL: `http://localhost:${GAPS_PORT}` });

  test("the list says what is wrong, and the preview still shows the side that can be worked out", async ({ page }) => {
    // P021 has no resale value and P023 no rent.
    await open(page, "/");
    await expect(card(page, "P021")).toContainText("Resale value is missing");
    await expect(card(page, "P023")).toContainText("Rent is missing");
    await expect(card(page, "P004")).toContainText("Asking price is missing");
    await expect(card(page, "P011")).toContainText("Rent can't be right");
    await expect(card(page, "P024")).toContainText("State and ZIP code don't match");
    // No figures in the list, because they would look like an answer.
    await expect(card(page, "P021")).not.toContainText(money(answer("P021").rentalProfit));
    const side = (name: string) => page.getByRole("dialog").locator("section").filter({
      has: page.getByRole("heading", { level: 3, name, exact: true }),
    }).last();
    await open(page, "/?preview=P021");
    await expect(side("Flip")).toContainText("Needs data");
    await expect(side("Rental")).toContainText(money(answer("P021").rentalProfit));
    await open(page, "/?preview=P023");
    await expect(side("Flip")).toContainText(money(answer("P023").flipProfit));
    await expect(side("Rental")).toContainText("Needs data");
  });

  test("no view ranks it, counts it as qualifying or makes it a top pick", async ({ page }) => {
    for (const view of ["", "?strategy=flip", "?strategy=rental"]) {
      await openUnfolded(page, "/" + view);
      expect((await idsIn(page.getByRole("region", { name: /^Verify data/ }))).sort()).toEqual(BAD);
      expect((await idsIn(pinned(page))).filter((id) => BAD.includes(id))).toEqual([]);
      for (const id of BAD) {
        await expect(card(page, id)).toContainText("Verify data");
        await expect(card(page, id)).toContainText("Not ranked");
      }
    }
    await open(page, "/");
    const left = rankedIds.filter((id) => !BAD.includes(id) && !isPending(id));
    expect(await idsIn(pinned(page))).toEqual(left.slice(0, 3));
    const qualifying = left.filter((id) => answer(id).meetsATarget);
    expect(await idsIn(aboveLine(page))).toEqual(qualifying.slice(3));
    await expect(overview(page)).toContainText(`${qualifying.length} of 25 available`);
    await expect(overview(page)).toContainText("5 with data issues");
  });

  test("two values that contradict each other can be settled by entering the local costs", async ({ page }) => {
    await open(page, "/house/P024");
    const notice = page.getByRole("region", { name: "Verify data" });
    await expect(notice).toContainText("is in TX, but the listing says NE");
    for (const [name, value] of [["Property tax", "1.4"], ["Insurance", "4582"]]) {
      await expect(notice).toBeVisible();
      await notice.getByRole("button", { name: `Enter ${name.toLowerCase()}` }).click();
      await page.getByRole("dialog").getByRole("textbox").fill(value);
      await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
    }
    await expect(notice).toBeHidden();
    await expect(page.getByTestId("house-score")).toHaveText(score(answer("P024").houseScore));
  });

  test("Compare and Shortlist mark it too, and never call its figures the best", async ({ page }) => {
    await saveToShortlist(page, ["P021", "P008", "P011"]);
    await open(page, "/shortlist");
    await expect(page.getByRole("listitem").filter({ hasText: property("P021").address })).toContainText("Verify data");
    await open(page, "/compare?houses=P021,P008,P011");
    await expect(page.getByRole("row", { name: /^Qualification/ }).getByText("Verify data")).toHaveCount(2);
    await expect(page.getByRole("table").getByText(/^(Highest|Lowest)$/)).toHaveCount(0);
  });

  test("with neither side scored it is still listed, unranked and never pinned", async ({ page }) => {
    await openUnfolded(page, "/");
    await expect(page.getByRole("article")).toHaveCount(answerKey.length);
    await expect(card(page, "P004").getByText("Not ranked")).toBeVisible();
    expect(await idsIn(pinned(page))).not.toContain("P004");
  });

  test("no page shows NaN or Infinity, or lets a data label break onto two lines", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await saveToShortlist(page, ["P021", "P023", "P004"]);
    for (const path of ["/", "/house/P021", "/house/P023", "/house/P004", "/shortlist", "/compare?houses=P021,P023,P004"]) {
      await openUnfolded(page, path);
      await expect(page.locator("main")).toContainText("Verify data");
      await expect(page.locator("main")).not.toContainText(/NaN|Infinity|undefined|null/);
      const lines = await page.locator("main").getByText(/^(Needs|Verify) data$/).evaluateAll((all) =>
        all.map((text) => new Set([...text.getClientRects()].map((line) => line.top)).size));
      for (const count of lines) expect(count).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
  });

  test("filling in the missing value scores the house, and it is saved", async ({ page }) => {
    await open(page, "/house/P021");
    await page.getByRole("button", { name: "Enter resale value" }).click();
    await expect(page.getByRole("dialog")).toContainText("Enter a value to calculate returns.");
    await page.getByRole("dialog").getByRole("textbox").fill(String(property("P021").arv_estimate));
    await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("region", { name: "Verify data" })).toBeHidden();
    await expect(page.getByTestId("house-score")).toHaveText(score(answer("P021").houseScore));
    await page.getByRole("button", { name: "Apply changes" }).click();
    await expectSaved(page);
    await refresh(page);
    await expect(page.getByTestId("house-score")).toHaveText(score(answer("P021").houseScore));
    await open(page, "/");
    expect((await idsIn(pinned(page)))[0]).toBe("P021");
  });
});

test.describe("when the database is down", () => {
  test.use({ baseURL: `http://localhost:${DOWN_PORT}` });

  for (const path of ["/", "/house/P021", "/settings", "/shortlist"]) {
    test(`${path} says what happened and offers to try again`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: "We couldn't load the houses" })).toBeVisible();
      // Nothing about the database itself, which could give away where it is.
      expect(await page.content()).not.toMatch(/local-db|postgres|the database is down/i);
      const reloaded = page.waitForEvent("load");
      await page.getByRole("button", { name: "Try again" }).click();
      await reloaded;
      await expect(page.getByRole("heading", { level: 1, name: "We couldn't load the houses" })).toBeVisible();
    });
  }
});
