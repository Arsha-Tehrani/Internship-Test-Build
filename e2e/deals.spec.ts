import { expect } from "@playwright/test";
import {
  aboveLine, answer, answerKey, belowLine, box, card, cardScore, expectIds, expectSaved, idsIn, money, open, pinned, property,
  rankedIds, rankOf, score, shortlistButton, test,
} from "./helpers";

const pending = answerKey.filter((a) => a.status === "Pending").map((a) => a.id);

test("the top 3 are P021, P023 and P004, in that order", async ({ page }) => {
  await open(page, "/");
  await expect(pinned(page)).toHaveAccessibleName("Look at these 3 first");
  await expectIds(pinned(page), ["P021", "P023", "P004"]);
});

test("every house is listed with the rank and score from the answer key", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("article")).toHaveCount(30);
  const shown = await page.getByRole("article").evaluateAll((cards) =>
    cards.map((c) => [
      c.querySelector("a")?.getAttribute("href")?.split("/").pop(),
      c.querySelector("p")?.textContent,
      c.querySelector("[data-testid=house-score]")?.textContent,
    ]),
  );
  shown.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  expect(shown).toEqual(answerKey.map((a) => [a.id, `Rank ${rankOf(a.id)}`, score(a.houseScore)]));
});

test("the line follows the better of the two scores, not the house score", async ({ page }) => {
  await open(page, "/");
  const rest = rankedIds.filter((id) => !["P021", "P023", "P004"].includes(id));
  await expectIds(aboveLine(page), rest.filter((id) => answer(id).meetsATarget));
  await expectIds(belowLine(page), rest.filter((id) => !answer(id).meetsATarget));
});

test("P026 scores just over 50 but sits below the line", async ({ page }) => {
  await open(page, "/");
  await expect(cardScore(page, "P026")).toHaveText("51");
  await expect(card(page, "P026")).toContainText("Misses both targets");
  expect(await idsIn(belowLine(page))).toContain("P026");
  await expect(belowLine(page)).toContainText("A house score of 50 or more can still land here");
});

test("pending houses keep their rank and label but are never pinned", async ({ page }) => {
  await open(page, "/");
  for (const id of pending) await expect(card(page, id).getByText("Pending", { exact: true })).toBeVisible();
  const top = await idsIn(pinned(page));
  expect(top.filter((id) => pending.includes(id))).toEqual([]);
});

test("a pending house stays out of the top 3 even when it is the best in the list", async ({ page }) => {
  await open(page, "/house/P012");
  await box(page, "Resale value").fill("2000000");
  await expectSaved(page);
  await page.getByRole("link", { name: "All deals" }).click();
  await expect(card(page, "P012")).toContainText("Rank 1");
  await expect(card(page, "P012")).toContainText("Pending");
  await expectIds(pinned(page), ["P021", "P023", "P004"]);
});

test("a card shows what the spec asks for", async ({ page }) => {
  await open(page, "/");
  const best = card(page, "P021");
  const { address, city, beds, baths, sqft, days_listed, list_price } = property("P021");
  for (const text of ["$110k", "$26k/yr", address, city, money(list_price), `${beds} beds`, `${baths} baths`, `${sqft.toLocaleString("en-US")} sqft`, `${days_listed} days`]) {
    await expect(best).toContainText(text);
  }
  await expect(best).toContainText("Works both ways");
  await expect(best).toContainText("Verify");
  await expect(shortlistButton(page, "P021")).toBeVisible();
  // The house score is the biggest thing on the card.
  const sizes = await best.evaluate((el) => {
    const size = (node: Element) => parseFloat(getComputedStyle(node).fontSize);
    const big = el.querySelector("[data-testid=house-score]") as Element;
    return { big: size(big), others: Math.max(...[...el.querySelectorAll("*")].filter((n) => !big.contains(n) && !n.contains(big)).map(size)) };
  });
  expect(sizes.big).toBeGreaterThan(sizes.others * 1.5);
});

test("the stronger option and a loss are said in words, not only in color", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByText("Stronger option", { exact: true })).toHaveCount(30);
  await expect(card(page, "P021").getByText("Rental $26k/yr").locator("xpath=ancestor::div[1]")).toContainText("Stronger option");
  await expect(card(page, "P010")).toContainText("Loss of −$51k");
  await expect(card(page, "P010").getByRole("img", { name: /^Flip score: 0 .*misses your target/ })).toBeVisible();
  await expect(card(page, "P021").getByRole("img", { name: /^Flip score: 91 .*meets your target/ })).toBeVisible();
});

test("when both scores are 0 neither side is highlighted", async ({ page }) => {
  await open(page, "/house/P010");
  await box(page, "Rent").fill("0");
  await expectSaved(page);
  await page.getByRole("link", { name: "All deals" }).click();
  await expect(cardScore(page, "P010")).toHaveText("0");
  await expect(card(page, "P010")).not.toContainText("Stronger option");
});
