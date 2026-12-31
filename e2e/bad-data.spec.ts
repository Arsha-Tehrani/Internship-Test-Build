import { expect } from "@playwright/test";
import { answer, answerKey, card, expectSaved, idsIn, money, open, openUnfolded, pinned, property, refresh, saveToShortlist, score, test } from "./helpers";
import { DOWN_PORT, GAPS_PORT } from "./support/ports";

/** Two things the seed data and a healthy database never show. See support/local-db.ts. */

test.describe("when a listing misses a value", () => {
  test.use({ baseURL: `http://localhost:${GAPS_PORT}` });

  test("the side that needs it says so and the other side still has its score", async ({ page }) => {
    // P021 has no resale value and P023 no rent.
    await open(page, "/");
    await expect(card(page, "P021")).toContainText(money(answer("P021").rentalProfit));
    await expect(card(page, "P023")).toContainText(money(answer("P023").flipProfit));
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

  test("a view that needs the missing value puts the house last instead of guessing", async ({ page }) => {
    await open(page, "/?strategy=flip");
    const unscored = page.getByRole("region", { name: /^Needs data/ });
    expect(await idsIn(unscored)).toContain("P021");
    await expect(card(page, "P021")).toContainText("Not ranked");
  });

  test("with neither side scored it goes last, unranked and never pinned", async ({ page }) => {
    await openUnfolded(page, "/");
    await expect(page.getByRole("article")).toHaveCount(answerKey.length);
    await expect(card(page, "P004").getByText("Not ranked")).toBeVisible();
    await expect(card(page, "P004")).toContainText("Needs data");
    expect((await idsIn(page)).at(-1)).toBe("P004");
    expect(await idsIn(pinned(page))).not.toContain("P004");
  });

  test("no page shows NaN or Infinity, or lets 'Needs data' break onto two lines", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await saveToShortlist(page, ["P021", "P023", "P004"]);
    for (const path of ["/", "/house/P021", "/house/P023", "/house/P004", "/shortlist", "/compare?houses=P021,P023,P004"]) {
      await openUnfolded(page, path);
      await expect(page.locator("main")).toContainText("Needs data");
      await expect(page.locator("main")).not.toContainText(/NaN|Infinity|undefined|null/);
      const lines = await page.locator("main").getByText(/^Needs data$/).evaluateAll((all) =>
        all.map((text) => new Set([...text.getClientRects()].map((line) => line.top)).size));
      for (const count of lines) expect(count).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
  });

  test("filling in the missing value scores the house, and it is saved", async ({ page }) => {
    await open(page, "/house/P021");
    await page.getByRole("tab", { name: "Assumptions" }).click();
    await expect(page.locator("#field-resaleValue")).toContainText("Enter a value to calculate returns.");
    await page.locator("#field-resaleValue").getByRole("textbox").fill(String(property("P021").arv_estimate));
    await expect(page.getByTestId("house-score")).toHaveText(score(answer("P021").houseScore));
    await page.getByRole("button", { name: "Apply changes" }).click();
    await expectSaved(page);
    await refresh(page);
    await expect(page.getByTestId("house-score")).toHaveText(score(answer("P021").houseScore));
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
