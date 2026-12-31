import { expect } from "@playwright/test";
import {
  aboveLine, answer, answerKey, belowLine, box, card, cardScore, closest, expectIds, expectSaved, idsIn, isPending, money, open, overview, percent,
  pinned, property, rankBy, rankedIds, unfold, score, shortlistButton, strategy, test,
} from "./helpers";

const pending = answerKey.map((a) => a.id).filter(isPending);
const availableIds = rankedIds.filter((id) => !isPending(id));
const TOP = availableIds.slice(0, 3);

test("the top three follow the stress-adjusted answer key", async ({ page }) => {
  await open(page, "/");
  await expect(pinned(page)).toHaveAccessibleName("Top qualifying properties (3)");
  await expectIds(pinned(page), TOP);
  for (const id of TOP) await expect(cardScore(page, id)).toHaveText(score(answer(id).houseScore));
});

test("the first line says how many qualify, not counting pending houses", async ({ page }) => {
  await open(page, "/");
  const qualify = answerKey.filter((a) => a.meetsATarget);
  const available = qualify.filter((a) => !isPending(a.id)).length;
  expect(available).toBeLessThan(qualify.length);
  await expect(overview(page)).toContainText(`${available} of ${availableIds.length} available properties qualify`);
  await expect(overview(page)).toContainText("30 total");
  await expect(overview(page)).toContainText(`${pending.length} pending`);
});

test("every house has its rank, and the profit and return of its stronger option, from the answer key", async ({ page }) => {
  await open(page, "/");
  await unfold(page);
  await expect(page.getByRole("article")).toHaveCount(30);
  const shown = await page.getByRole("article").evaluateAll((cards) =>
    cards.map((c) => ({ id: c.querySelector("a")?.getAttribute("href")?.split("/").pop() ?? "", rank: c.querySelector("p")?.textContent, text: c.textContent ?? "" })));
  for (const { id, rank, text } of shown) {
    const a = answer(id);
    const rental = a.rentalScore > a.flipScore;
    if (isPending(id)) expect(rank, id).toContain("Not ranked");
    else expect(rank, id).toBe(`Rank ${availableIds.indexOf(id) + 1}`);
    expect(text, id).toContain(money(rental ? a.rentalProfit : a.flipProfit));
    expect(text, id).toContain(percent(rental ? a.rentalReturn : a.flipReturn));
  }
});

test("houses that qualify come first, and each list keeps rank order", async ({ page }) => {
  await open(page, "/");
  const rest = availableIds.filter((id) => !TOP.includes(id));
  await expectIds(aboveLine(page), rest.filter((id) => answer(id).meetsATarget));
  const below = rest.filter((id) => !answer(id).meetsATarget);
  const toggle = belowLine(page).locator("summary");
  await expect(toggle).toContainText("Below minimum (" + below.length + ")");
  await expect(belowLine(page).getByRole("article")).toHaveCount(0);
  await toggle.click();
  await expectIds(belowLine(page), below);
  await expectIds(page.getByRole("region", { name: /^Pending/ }), rankedIds.filter(isPending));
  expect((await idsIn(page)).sort()).toEqual(answerKey.map((a) => a.id).sort());
});

test("a backup weight of one puts P026 above 50 without qualifying it", async ({ page }) => {
  const { flipScore, rentalScore, meetsATarget } = answer("P026");
  expect(meetsATarget).toBe(false);
  expect(flipScore + rentalScore - flipScore * rentalScore / 100).toBeGreaterThan(50);
  await open(page, "/settings");
  await unfold(page, "Scoring model");
  await box(page, "How much a backup plan matters").fill("1");
  await expectSaved(page);
  await open(page, "/");
  await unfold(page);
  expect(await idsIn(belowLine(page))).toContain("P026");
  await expect(card(page, "P026")).toContainText(/below minimum/i);
  await expect(page.locator("main")).toContainText(/80%.*downside.*20%/);
});

test("pending houses are labeled and unranked but are never featured", async ({ page }) => {
  await open(page, "/");
  for (const id of pending) await expect(card(page, id).getByText("Pending", { exact: true })).toBeVisible();
  expect((await idsIn(pinned(page))).filter(isPending)).toEqual([]);
});

test("every pending house says what pending means and that the listing gives no reason", async ({ page }) => {
  await open(page, "/");
  await expect(overview(page)).toContainText(`${pending.length} pending (likely under contract)`);
  await expect(page.getByRole("region", { name: /^Pending/ })).toContainText("the seller has accepted an offer");
  for (const { id } of answerKey) {
    const line = card(page, id).getByText("Likely under contract. The listing gives no reason.");
    await expect(line, id).toHaveCount(isPending(id) ? 1 : 0);
  }
  for (const id of pending) {
    for (const path of [`/?preview=${id}`, `/house/${id}`]) {
      await open(page, path);
      const notice = page.getByRole("region", { name: "Pending sale" });
      await expect(notice).toContainText("the seller has accepted an offer");
      await expect(notice).toContainText(`Confirm with the source: ${property(id).source}.`);
    }
  }
  await open(page, "/house/P021");
  await expect(page.getByRole("region", { name: "Pending sale" })).toHaveCount(0);
});

test("a pending house stays out of the top 3 even when it is the best in the list", async ({ page }) => {
  await open(page, "/house/P012");
  await page.getByRole("tab", { name: "Assumptions" }).click();
  await unfold(page);
  await box(page, "Resale value").fill("2000000");
  await page.getByRole("button", { name: "Apply changes" }).click();
  await expectSaved(page);
  await page.getByRole("link", { name: "All deals" }).click();
  await expect(card(page, "P012")).toContainText("Not ranked");
  await expect(card(page, "P012")).toContainText("Pending");
  await expectIds(pinned(page), TOP);
});

test("a top card leads with the money, and the score is a small detail", async ({ page }) => {
  await open(page, "/");
  const best = card(page, "P021");
  const { address, city, list_price } = property("P021");
  const a = answer("P021");
  for (const text of [address, city, "Asking " + money(list_price), money(a.flipProfit), percent(a.flipReturn), money(a.flipCashIn),
    "Project ROI", "Both competitive", "Unusually high flip return", "Rental: " + money(a.rentalProfit) + "/yr", percent(a.rentalReturn)]) {
    await expect(best).toContainText(text);
  }
  await expect(best).toContainText(/39\.3 (percentage )?points above your 10% minimum/);
  await expect(shortlistButton(page, "P021")).toBeVisible();
  const size = (text: string) => best.getByText(text, { exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(await size(money(a.flipProfit))).toBeGreaterThan(await size(score(a.houseScore)));
});

test("qualifying and a loss are said in words, not only in color", async ({ page }) => {
  await open(page, "/?strategy=flip");
  await unfold(page);
  await expect(card(page, "P010")).toContainText("Loss of " + money(answer("P010").flipProfit));
  await expect(card(page, "P010")).toContainText("below minimum");
  await expect(card(page, "P023")).toContainText(/Qualified: 43\.1 (percentage )?points above your 10% minimum/);
});

test("recommendations avoid instructions to buy, flip or rent", async ({ page }) => {
  for (const path of ["/", "/?preview=P021", "/house/P021", "/compare?houses=P021,P023", "/settings"]) {
    await open(page, path);
    await expect(page.locator("body")).not.toContainText(/you should (flip|rent|buy)|best strategy/i);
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
      const available = ids.filter((id) => !isPending(id));
      const featured = available.slice(0, 3);
      await expectIds(pinned(page), featured);
      await expect(overview(page)).toContainText(`${qualify} of ${available.length} available properties qualify as a ${name.toLowerCase()}`);
      await unfold(page);
      const shown = await page.getByRole("article").evaluateAll((cards) =>
        cards.map((c) => [c.querySelector("a")?.getAttribute("href")?.split("/").pop(), c.querySelector("p")?.textContent]));
      expect(Object.fromEntries(shown.filter(([id]) => id && !isPending(id)))).toEqual(Object.fromEntries(available.map((id, i) => [id, `Rank ${i + 1}`])));
      for (const id of ids) await expect(card(page, id)).toContainText(money(name === "Flip" ? answer(id).flipProfit : answer(id).rentalProfit));
      await expect(pinned(page).getByText("Showing " + name.toLowerCase() + " estimates")).toHaveCount(3);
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
    await expect(overview(page)).toContainText("0 of 25 available properties qualify");
    const ids = await idsIn(closest(page));
    expect(ids).toHaveLength(3);
    expect(ids.filter(isPending)).toEqual([]);
    for (const id of ids) await expect(card(page, id)).toContainText("Below minimum:");
  });

  test("one: it stands alone, with the closest two apart from it", async ({ page }) => {
    await setMinimums(page, "50", "50");
    await expect(pinned(page)).toHaveAccessibleName("Top qualifying properties (1)");
    await expectIds(pinned(page), ["P023"]);
    await expect(closest(page)).toHaveAccessibleName("Closest to qualifying");
    expect(await idsIn(closest(page))).toHaveLength(2);
  });

  test("two: two picks and one that comes close", async ({ page }) => {
    await setMinimums(page, "45", "50");
    await expect(pinned(page)).toHaveAccessibleName("Top qualifying properties (2)");
    expect((await idsIn(pinned(page))).sort()).toEqual(["P021", "P023"]);
    expect(await idsIn(closest(page))).toHaveLength(1);
  });
});

test("a house just below the minimum says what price would qualify", async ({ page }) => {
  await open(page, "/");
  await unfold(page);
  // The answer key has the highest price for each option. Within 10% of asking is worth a mention.
  for (const a of answerKey) {
    const asking = property(a.id).list_price;
    const cut = Math.min(1 - a.maxOfferFlip / asking, 1 - a.maxOfferRental / asking);
    const text = card(page, a.id).getByText(/^Qualifies as a (flip|rental) at/);
    if (isPending(a.id) || a.meetsATarget || cut > 0.1) await expect(text, a.id).toHaveCount(0);
    else await expect(text, a.id).toContainText(money(Math.floor(Math.max(a.maxOfferFlip, a.maxOfferRental))));
  }
});

test("sorting by price keeps listings in their qualification groups", async ({ page }) => {
  await open(page, "/");
  const compact = aboveLine(page).getByRole("combobox", { name: "Sort by" });
  const menu = await compact.isVisible();
  if (menu) await compact.selectOption("price");
  else await aboveLine(page).getByRole("button", { name: "Assumed purchase price" }).click();
  await expect(page).toHaveURL(/sort=price/);
  const rest = availableIds.filter((id) => !TOP.includes(id));
  const byPrice = (ids: string[]) => [...ids].sort((a, b) => property(a).list_price - property(b).list_price);
  await unfold(page);
  await expectIds(belowLine(page), byPrice(rest.filter((id) => !answer(id).meetsATarget)));
  await expectIds(aboveLine(page), byPrice(rest.filter((id) => answer(id).meetsATarget)));
  await expectIds(pinned(page), TOP);
  // A flip profit and a yearly rental profit don't belong in one order.
  const profit = menu ? compact.locator('option[value="profit"]') : aboveLine(page).getByRole("button", { name: "Profit" });
  await expect(profit).toHaveCount(0);
  await strategy(page, "Flip").click();
  await expect(profit).toHaveCount(1);
});

test("five or more houses fit on a phone screen once she scrolls to the list", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await open(page, "/");
  const heights = await aboveLine(page).getByRole("article").evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
  // 844px of a common phone, less the header and the navigation.
  const room = 844 - 48 - 57;
  expect(room / (heights.reduce((sum, height) => sum + height, 0) / heights.length)).toBeGreaterThan(5);
});
