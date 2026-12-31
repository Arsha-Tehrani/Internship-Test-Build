import { expect, type Page } from "@playwright/test";
import {
  allHouses, answer, answerKey, box, card, closest, expectIds, expectSaved, idsIn, isPending, open, openPreview, overview, percent, pinned, preview,
  property, rankBy, rankedIds, unfold, refresh, showFilters, test,
} from "./helpers";

type House = (typeof allHouses)[number];

async function choose(page: Page, choices: Record<string, string>) {
  await showFilters(page);
  let count = 0;
  for (const [label, option] of Object.entries(choices)) {
    await page.getByLabel(label, { exact: true }).selectOption(option);
    // Like a person: see the result before choosing the next. The last test here covers quicker changes.
    await expect(page.getByRole("button", { name: /^Filters/, includeHidden: true })).toHaveText(`Filters (${++count})`);
  }
}

/** The right houses, the right three on top, no pending house on top, and rank numbers from the full list. */
async function expectMatches(page: Page, matches: (house: House) => boolean) {
  const ids = rankedIds.filter((id) => matches(property(id)));
  expect(ids.length, "this filter should match something").toBeGreaterThan(0);
  await expect(page.getByText(`Showing ${ids.length} of 30 houses`)).toBeVisible();
  await unfold(page);
  await expect.poll(async () => (await idsIn(page)).sort()).toEqual([...ids].sort());
  const matchesAvailable = ids.filter((id) => !isPending(id));
  const qualifying = matchesAvailable.filter((id) => answer(id).meetsATarget);
  await expect(overview(page)).toContainText(`${qualifying.length} of ${matchesAvailable.length} available`);
  await expect(overview(page)).toContainText(`${ids.length - matchesAvailable.length} pending`);
  const featured = matchesAvailable.slice(0, 3);
  const picks = featured.filter((id) => answer(id).meetsATarget);
  await expectIds(pinned(page), picks);
  await expectIds(closest(page), featured.filter((id) => !picks.includes(id)));
  if (picks.length > 0) await expect(pinned(page)).toHaveAccessibleName(/match/);
  const available = rankedIds.filter((id) => !isPending(id));
  for (const id of ids) {
    const rank = card(page, id).locator("p").first();
    if (isPending(id)) await expect(rank).toContainText("Not ranked");
    else await expect(rank).toHaveText(`Rank ${available.indexOf(id) + 1}`);
  }
}

const cases: { name: string; choices: Record<string, string>; matches: (house: House) => boolean }[] = [
  { name: "city", choices: { City: "Atlanta, GA" }, matches: (h) => h.city === "Atlanta" },
  { name: "lowest price", choices: { "Lowest price": "200000" }, matches: (h) => h.list_price >= 200000 },
  { name: "highest price", choices: { "Highest price": "150000" }, matches: (h) => h.list_price <= 150000 },
  { name: "beds", choices: { Beds: "4" }, matches: (h) => h.beds >= 4 },
  { name: "property type", choices: { "Property type": "Townhouse" }, matches: (h) => h.property_type === "Townhouse" },
  {
    name: "all of them together",
    choices: { City: "Atlanta, GA", "Lowest price": "100000", "Highest price": "200000", Beds: "4", "Property type": "Single Family" },
    matches: (h) => h.city === "Atlanta" && h.list_price >= 100000 && h.list_price <= 200000 && h.beds >= 4 && h.property_type === "Single Family",
  },
];

for (const { name, choices, matches } of cases) {
  test(`filter by ${name}, then clear`, async ({ page }) => {
    await open(page, "/");
    await choose(page, choices);
    await expectMatches(page, matches);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByRole("article", { includeHidden: true })).toHaveCount(30);
    await expect(pinned(page)).toHaveAccessibleName("Top qualifying properties (3)");
    await expectIds(pinned(page), rankedIds.filter((id) => !isPending(id)).slice(0, 3));
  });
}

test("no matches says so and offers to clear", async ({ page }) => {
  await open(page, "/");
  await choose(page, { City: "Memphis, TN", Beds: "5" });
  await expect(page.getByRole("heading", { name: "No houses match your filters" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByRole("article", { includeHidden: true })).toHaveCount(30);
});

test("when only pending houses match, none is pinned and they stay in the list", async ({ page }) => {
  await open(page, "/");
  // Houston townhouses: only P009, which is pending.
  await choose(page, { City: "Houston, TX", "Property type": "Townhouse" });
  await expectIds(page, ["P009"]);
  await expect(pinned(page)).toHaveCount(0);
  await expect(page.getByText(/All matching listings are pending/)).toBeVisible();
  await expect(card(page, "P009")).toContainText("Pending");
});

test("pending houses stay out of the pinned matches after a settings change", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Minimum flip ROI").fill("25");
  await expectSaved(page);
  await open(page, "/");
  await choose(page, { City: "Atlanta, GA" });
  await expect(page.getByText("Showing 7 of 30 houses")).toBeVisible();
  const top = [...(await idsIn(pinned(page))), ...(await idsIn(closest(page)))];
  expect(top).toHaveLength(3);
  expect(top.filter(isPending)).toEqual([]);
});

test("filters survive a refresh and coming back from a house", async ({ page }) => {
  await open(page, "/?strategy=flip&sort=price");
  await choose(page, { "Property type": "Duplex" });
  const shown = page.getByText("Showing 5 of 30 houses");
  await expect(shown).toBeVisible();
  await refresh(page);
  await expect(shown).toBeVisible();
  await openPreview(page, "P029");
  await preview(page).getByRole("link", { name: "Full analysis" }).click();
  await expect(page).toHaveURL(/\/house\/P029$/);
  await page.getByRole("link", { name: "All deals" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/" && url.searchParams.get("strategy") === "flip" && url.searchParams.get("sort") === "price");
  if (await preview(page).isVisible()) await preview(page).getByRole("button", { name: "Close" }).click();
  await expect(shown).toBeVisible();
});

test("filters changed in quick succession are all kept", async ({ page }) => {
  const crashes: string[] = [];
  page.on("pageerror", (error) => crashes.push(error.message));
  // Whether one gets lost depends on timing, so this tries different gaps. Safari allows 100 address changes
  // in 10 seconds and each choice takes up to two, so it starts on a fresh page every few rounds.
  for (const gaps of [[0, 5, 10, 20], [0, 2, 30, 45], [1, 5, 15, 25]]) {
    await open(page, "/");
    await showFilters(page);
    const lost = await page.evaluate(async (gaps) => {
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const wanted = ["Atlanta, GA", "100000", "200000", "4", "Single Family"];
      const problems: string[] = [];
      for (const gap of gaps) {
        const selects = [...document.querySelectorAll<HTMLSelectElement>("#filters select")];
        for (const [i, select] of selects.entries()) {
          select.value = wanted[i];
          select.dispatchEvent(new Event("change", { bubbles: true }));
          await wait(gap);
        }
        await wait(300);
        const kept = selects.map((select) => (select.isConnected ? select.value : "gone"));
        if (kept.join() !== wanted.join()) problems.push(`gap ${gap}ms kept only: ${kept.filter(Boolean).join(", ")}`);
        [...document.querySelectorAll<HTMLButtonElement>("main button")].find((button) => button.textContent === "Clear filters")?.click();
        await wait(100);
      }
      return problems;
    }, gaps);
    expect(lost).toEqual([]);
  }
  expect(crashes).toEqual([]);
});

test.describe("cash available", () => {
  const cash = async (page: Page, amount: string) => {
    await showFilters(page);
    await expect(page.getByText("Includes purchase, renovations and transaction costs.")).toBeVisible();
    await box(page, "Cash available").fill(amount);
    await box(page, "Cash available").press("Enter");
  };
  /** What the list should be, worked out from the answer key. An option that costs too much counts for nothing. */
  const expected = (limit: number) => {
    const fits = (amount: number) => Math.round(amount) <= limit;
    const options = (a: (typeof answerKey)[number]) => [
      ...(fits(a.flipCashIn) ? [{ score: a.flipScore, qualifies: a.flipReturn >= 0.1 }] : []),
      ...(fits(a.rentalCashIn) ? [{ score: a.rentalScore, qualifies: a.rentalReturn >= 0.08 }] : []),
    ].sort((x, y) => y.score - x.score);
    return rankBy(
      (a) => options(a).some((o) => o.qualifies),
      (a) => { const [best, backup] = options(a); return best.score + (0.3 * (100 - best.score) * (backup?.score ?? 0)) / 100; },
      answerKey.filter((a) => options(a).length > 0),
    );
  };

  test("leaves out houses that need more, and ranks the rest again", async ({ page }) => {
    await open(page, "/");
    await cash(page, "170000");
    const ids = expected(170_000);
    expect(ids.length).toBeGreaterThan(3);
    await expect(page.getByText(`Showing ${ids.length} of 30 houses that need $170,000 in cash or less`)).toBeVisible();
    await unfold(page);
    expect((await idsIn(page)).sort()).toEqual([...ids].sort());
    for (const [i, id] of ids.filter((id) => !isPending(id)).entries()) await expect(card(page, id).locator("p").first()).toHaveText(`Rank ${i + 1}`);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByRole("article", { includeHidden: true })).toHaveCount(30);
    await expect(box(page, "Cash available")).toHaveValue("");
  });

  test("is about the whole deal, not the price, and exactly enough is enough", async ({ page }) => {
    const { rentalCashIn, flipCashIn, rentalReturn } = answer("P021");
    const enough = Math.round(rentalCashIn);
    expect(property("P021").list_price).toBeLessThan(enough);
    expect(enough).toBeLessThan(Math.round(flipCashIn));
    await open(page, `/?cash=${enough}&city=Dallas%2C+TX`);
    await expect(card(page, "P021")).toContainText(percent(rentalReturn));
    await expect(card(page, "P021")).toContainText("Flip needs more cash than you have");
    await expect(card(page, "P021")).toContainText("Rental preferred");
    await open(page, `/?cash=${enough - 1}&city=Dallas%2C+TX`);
    await expect(page.getByText(/^Showing/)).toBeVisible();
    await expect(page.locator('article a[href="/house/P021"]')).toHaveCount(0);
  });

  test("counts only what fits as qualifying", async ({ page }) => {
    await open(page, "/?cash=170000");
    const fits = (amount: number) => Math.round(amount) <= 170_000;
    const count = answerKey.filter((a) => !isPending(a.id) && ((a.flipReturn >= 0.1 && fits(a.flipCashIn)) || (a.rentalReturn >= 0.08 && fits(a.rentalCashIn)))).length;
    await expect(overview(page)).toContainText(`${count} of ${expected(170_000).filter((id) => !isPending(id)).length} available properties qualify`);
  });

  test("a wrong amount is explained and changes nothing", async ({ page }) => {
    await open(page, "/");
    await cash(page, "lots");
    await expect(page.getByRole("alert").filter({ hasText: "Enter a dollar amount" })).toBeVisible();
    await expect(page.getByRole("article", { includeHidden: true })).toHaveCount(30);
  });

  test("too little cash for anything says so", async ({ page }) => {
    await open(page, "/?cash=1000");
    await expect(page.getByRole("heading", { name: "No houses match your filters" })).toBeVisible();
    await expect(page.locator("main")).toContainText("Nothing here fits that much cash");
  });
});
