import { expect } from "@playwright/test";
import {
  aboveLine, answer, answerKey, belowLine, box, card, cardScore, closest, expectIds, expectSaved, idsIn, isPending, money, open, overview, percent,
  pinned, property, rankBy, rankedIds, rankOf, score, shortlistButton, strategy, test,
} from "./helpers";

const pending = answerKey.map((a) => a.id).filter(isPending);
const TOP = ["P021", "P023", "P004"];

test("the top 3 are P021, P023 and P004, in that order", async ({ page }) => {
  await open(page, "/");
  await expect(pinned(page)).toHaveAccessibleName("Look at these 3 first");
  await expectIds(pinned(page), TOP);
  for (const id of TOP) await expect(cardScore(page, id)).toHaveText(score(answer(id).houseScore));
});

test("the first line says how many qualify, not counting pending houses", async ({ page }) => {
  await open(page, "/");
  const qualify = answerKey.filter((a) => a.meetsATarget);
  const available = qualify.filter((a) => !isPending(a.id)).length;
  expect([qualify.length, available]).toEqual([17, 12]);
  await expect(overview(page)).toContainText("12 qualify");
  await expect(overview(page)).toContainText("30 analyzed");
  await expect(aboveLine(page)).toContainText("5 are pending, so not counted at the top.");
});

test("every house has its rank, and the profit and return of its stronger option, from the answer key", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("article")).toHaveCount(30);
  const shown = await page.getByRole("article").evaluateAll((cards) =>
    cards.map((c) => ({ id: c.querySelector("a")?.getAttribute("href")?.split("/").pop() ?? "", rank: c.querySelector("p")?.textContent, text: c.textContent ?? "" })));
  for (const { id, rank, text } of shown) {
    const a = answer(id);
    const rental = a.rentalScore > a.flipScore;
    expect(rank, id).toBe(`Rank ${rankOf(id)}`);
    expect(text, id).toContain(money(rental ? a.rentalProfit : a.flipProfit) + (rental ? "/yr" : ""));
    expect(text, id).toContain(percent(rental ? a.rentalReturn : a.flipReturn));
  }
});

test("houses that qualify come first, and each list keeps rank order", async ({ page }) => {
  await open(page, "/");
  const rest = rankedIds.filter((id) => !TOP.includes(id));
  await expectIds(aboveLine(page), rest.filter((id) => answer(id).meetsATarget));
  await expectIds(belowLine(page), rest.filter((id) => !answer(id).meetsATarget));
});

test("P026 scores just over 50 but does not qualify", async ({ page }) => {
  await open(page, "/");
  expect(answer("P026").houseScore).toBeGreaterThan(50);
  expect(await idsIn(belowLine(page))).toContain("P026");
  await expect(card(page, "P026")).toContainText("below minimum");
  await expect(belowLine(page)).toContainText("A score of 50 or more can still land here");
});

test("pending houses keep their rank and label but are never featured", async ({ page }) => {
  await open(page, "/");
  for (const id of pending) await expect(card(page, id).getByText("Pending", { exact: true })).toBeVisible();
  expect((await idsIn(pinned(page))).filter(isPending)).toEqual([]);
});

test("a pending house stays out of the top 3 even when it is the best in the list", async ({ page }) => {
  await open(page, "/house/P012");
  await box(page, "Resale value").fill("2000000");
  await expectSaved(page);
  await page.getByRole("link", { name: "All deals" }).click();
  await expect(card(page, "P012")).toContainText("Rank 1");
  await expect(card(page, "P012")).toContainText("Pending");
  await expectIds(pinned(page), TOP);
});

test("a top card leads with the money, and the score is a small detail", async ({ page }) => {
  await open(page, "/");
  const best = card(page, "P021");
  const { address, city, list_price } = property("P021");
  const { rentalProfit, rentalReturn, rentalCashIn } = answer("P021");
  for (const text of [address, city, money(list_price), `${money(rentalProfit)}/yr`, percent(rentalReturn), money(rentalCashIn), "4.0 points above your 8% minimum", "3 to verify"]) {
    await expect(best).toContainText(text);
  }
  await expect(best).toContainText("Rental is the stronger option");
  await expect(best).toContainText("Flip: $110k, 49.3%");
  await expect(shortlistButton(page, "P021")).toBeVisible();
  const size = (text: string) => best.getByText(text, { exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(await size(money(rentalProfit))).toBeGreaterThan((await size(score(answer("P021").houseScore))) * 1.2);
});

test("qualifying and a loss are said in words, not only in color", async ({ page }) => {
  await open(page, "/?strategy=flip");
  await expect(card(page, "P010")).toContainText("Loss of −$51,118");
  await expect(card(page, "P010")).toContainText("below minimum");
  await expect(card(page, "P023")).toContainText("Qualified: 43.1 points above your 10% minimum");
});

test("the app never tells her which option to pick", async ({ page }) => {
  for (const path of ["/", "/?preview=P021", "/house/P021", "/compare?houses=P021,P023", "/settings"]) {
    await open(page, path);
    await expect(page.locator("body")).not.toContainText(/preferred strategy|we recommend|you should (flip|rent|buy)|best strategy/i);
  }
});

test.describe("Both, Flip and Rental", () => {
  const views = {
    Flip: { ids: rankBy((a) => a.flipReturn >= 0.1, (a) => a.flipScore), qualify: answerKey.filter((a) => a.flipReturn >= 0.1 && !isPending(a.id)).length },
    Rental: { ids: rankBy((a) => a.rentalReturn >= 0.08, (a) => a.rentalScore), qualify: answerKey.filter((a) => a.rentalReturn >= 0.08 && !isPending(a.id)).length },
  } as const;

  test("opens on Both, whatever was chosen last time", async ({ page }) => {
    await open(page, "/");
    await expect(strategy(page, "Both")).toBeChecked();
    await strategy(page, "Rental").click();
    await expect(page).toHaveURL(/strategy=rental/);
    await open(page, "/");
    await expect(strategy(page, "Both")).toBeChecked();
  });

  for (const name of ["Flip", "Rental"] as const) {
    test(`${name} ranks by that option alone and shows only its money`, async ({ page }) => {
      await open(page, "/");
      await strategy(page, name).click();
      const { ids, qualify } = views[name];
      const featured = ids.filter((id) => !isPending(id)).slice(0, 3);
      await expectIds(pinned(page), featured);
      await expect(overview(page)).toContainText(`${qualify} qualify as a ${name.toLowerCase()}`);
      const shown = await page.getByRole("article").evaluateAll((cards) =>
        cards.map((c) => [c.querySelector("a")?.getAttribute("href")?.split("/").pop(), c.querySelector("p")?.textContent]));
      expect(Object.fromEntries(shown)).toEqual(Object.fromEntries(ids.map((id, i) => [id, `Rank ${i + 1}`])));
      for (const id of ids) await expect(card(page, id)).toContainText(money(name === "Flip" ? answer(id).flipProfit : answer(id).rentalProfit));
      await expect(page.getByText("stronger option")).toHaveCount(0);
      await strategy(page, "Both").click();
      await expectIds(pinned(page), TOP);
    });
  }
});

test.describe("when few houses qualify", () => {
  const setMinimums = async (page: Parameters<typeof open>[0], flip: string, rental: string) => {
    await open(page, "/settings");
    await box(page, "Minimum flip ROI").fill(flip);
    await box(page, "Minimum annual rental return").fill(rental);
    await expectSaved(page);
    await open(page, "/");
  };

  test("none: it says so, and never calls the closest ones picks", async ({ page }) => {
    await setMinimums(page, "100", "50");
    await expect(closest(page)).toHaveAccessibleName("No available house qualifies");
    await expect(closest(page)).toContainText("below your minimum, but they come closest");
    await expect(pinned(page)).toHaveCount(0);
    await expect(overview(page)).toContainText("0 qualify");
    const ids = await idsIn(closest(page));
    expect(ids).toHaveLength(3);
    expect(ids.filter(isPending)).toEqual([]);
    for (const id of ids) await expect(card(page, id)).toContainText("Below minimum:");
  });

  test("one: it stands alone, with the closest two apart from it", async ({ page }) => {
    await setMinimums(page, "50", "50");
    await expect(pinned(page)).toHaveAccessibleName("Look at this one first");
    await expectIds(pinned(page), ["P023"]);
    await expect(closest(page)).toHaveAccessibleName("Closest to qualifying");
    expect(await idsIn(closest(page))).toHaveLength(2);
  });

  test("two: two picks and one that comes close", async ({ page }) => {
    await setMinimums(page, "45", "50");
    await expect(pinned(page)).toHaveAccessibleName("Look at these 2 first");
    expect((await idsIn(pinned(page))).sort()).toEqual(["P021", "P023"]);
    expect(await idsIn(closest(page))).toHaveLength(1);
  });
});

test("a house just below the minimum says what price would qualify", async ({ page }) => {
  await open(page, "/");
  // The answer key has the highest price for each option. Within 10% of asking is worth a mention.
  for (const a of answerKey) {
    const asking = property(a.id).list_price;
    const cut = Math.min(1 - a.maxOfferFlip / asking, 1 - a.maxOfferRental / asking);
    const text = card(page, a.id).getByText(/^Qualifies as a (flip|rental) at/);
    if (a.meetsATarget || cut > 0.1) await expect(text, a.id).toHaveCount(0);
    else await expect(text, a.id).toContainText(money(Math.floor(Math.max(a.maxOfferFlip, a.maxOfferRental))));
  }
});

test("a wide screen can sort by a column without moving houses across the line", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone row has no column headings.");
  await open(page, "/");
  await aboveLine(page).getByRole("button", { name: "Price" }).click();
  await expect(page).toHaveURL(/sort=price/);
  const rest = rankedIds.filter((id) => !TOP.includes(id));
  const byPrice = (ids: string[]) => [...ids].sort((a, b) => property(a).list_price - property(b).list_price);
  await expectIds(aboveLine(page), byPrice(rest.filter((id) => answer(id).meetsATarget)));
  await expectIds(pinned(page), TOP);
  // A flip profit and a yearly rental profit don't belong in one order.
  await expect(aboveLine(page).getByRole("button", { name: "Profit" })).toHaveCount(0);
  await strategy(page, "Flip").click();
  await expect(aboveLine(page).getByRole("button", { name: "Profit" })).toBeVisible();
});

test("five or more houses fit on a phone screen once she scrolls to the list", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await open(page, "/");
  const heights = await aboveLine(page).getByRole("article").evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
  // 844px of a common phone, less the header and the navigation.
  const room = 844 - 48 - 57;
  expect(room / (heights.reduce((sum, height) => sum + height, 0) / heights.length)).toBeGreaterThan(5);
});
