import { expect } from "@playwright/test";
import {
  answer, box, card, cardScore, disclosure, expectSaved, field, measure, money, open, openUnfolded, percent, property, refresh, score, slider, summary, test,
  typeInto, unfold,
} from "./helpers";

const LABELS: Record<string, string> = { both: "Qualifies both ways", flip: "Qualifies as a flip", rental: "Qualifies as a rental", neither: "Below minimum" };

// P021 best, P010 loses money as a flip, P026 misses both narrowly, P027 rental only.
for (const id of ["P021", "P010", "P026", "P027"]) {
  test(`${id} shows the numbers from the answer key`, async ({ page }) => {
    const a = answer(id);
    const listing = property(id);
    await openUnfolded(page, `/house/${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.address);
    await expect(page.getByTestId("house-score")).toHaveText(score(a.houseScore));
    await expect(page.getByRole("main")).toContainText(LABELS[a.label]);
    await expect(page.getByText(`Listed ${listing.days_listed} ${listing.days_listed === 1 ? "day" : "days"}.`, { exact: true })).toBeVisible();

    const outlook = page.getByRole("region", { name: "Investment outlook" });
    const cells = (name: RegExp) => outlook.getByRole("row", { name }).getByRole("cell");
    await expect(cells(/^Est. profit/)).toContainText([money(a.flipProfit), money(a.rentalProfit)]);
    await expect(cells(/^Return/)).toContainText([percent(a.flipReturn), percent(a.rentalReturn)]);
    await expect(cells(/^Cash needed/)).toContainText([money(a.flipCashIn), money(a.rentalCashIn)]);
    await expect(cells(/^Result/)).toHaveText([a.flipReturn, a.rentalReturn].map((rate, i) => (rate >= [0.1, 0.08][i] ? "Qualified" : "Below minimum")));

    const flip = disclosure(page, "Flip calculation");
    await expect(flip.getByRole("row", { name: /^Resale value/ })).toContainText(money(listing.arv_estimate));
    await expect(flip.getByRole("row", { name: /^Repairs/ })).toContainText(money(-listing.repair_estimate));
    await expect(flip.getByRole("row", { name: /^Total cash in/ })).toContainText(money(a.flipCashIn));
    await expect(flip.getByRole("row", { name: a.flipProfit < 0 ? /^Flip loss/ : /^Flip profit/ })).toContainText(money(a.flipProfit));
    await expect(measure(flip, "Return")).toHaveText(percent(a.flipReturn));
    await expect(flip).toContainText("covers the whole project, not one year");
    await expect(flip).toContainText("before income tax and before any loan");

    const rental = disclosure(page, "Rental calculation");
    await expect(rental.getByRole("row", { name: /^Yearly rent,|^Yearly rent 12/ })).toContainText(money(listing.rent_estimate_monthly * 12));
    await expect(rental.getByRole("row", { name: /^Yearly rental profit/ })).toContainText(money(a.rentalProfit));
    await expect(rental.getByRole("row", { name: /^Total cash in/ })).toContainText(money(a.rentalCashIn));
    await expect(measure(rental, "Return each year")).toHaveText(percent(a.rentalReturn));
    await expect(measure(rental, "Years to break even")).toHaveText(`${a.breakEvenYears?.toFixed(1)} years`);
    await expect(measure(rental, "Years of rent to equal the flip profit")).toHaveText(
      a.yearsToEqualFlip === null ? "Not available" : `${a.yearsToEqualFlip.toFixed(1)} years`,
    );
    await expect(rental).toContainText("leaves out the value of the house you still own");

    const offer = page.getByRole("region", { name: "Maximum qualifying offer" });
    await expect(measure(offer, "As a flip")).toHaveText(money(Math.floor(a.maxOfferFlip)));
    await expect(measure(offer, "As a rental")).toHaveText(money(Math.floor(a.maxOfferRental)));
    await expect(offer).toContainText(`Asking price ${money(listing.list_price)}`);
    const below = listing.list_price - Math.floor(a.maxOfferFlip);
    if (below > 0) await expect(offer).toContainText(`${money(below)} (${percent(below / listing.list_price)}) below asking`);

    const market = disclosure(page, "Compared with the market");
    await expect(measure(market, "Flip market score")).toHaveText(score(a.flipMarketScore));
    await expect(measure(market, "Rental market score")).toHaveText(score(a.rentalMarketScore));
    const scores = disclosure(page, "How the score works");
    await expect(measure(scores, "Flip score")).toHaveText(score(a.flipScore));
    await expect(measure(scores, "Rental score")).toHaveText(score(a.rentalScore));
    await expect(measure(scores, "House score")).toHaveText(score(a.houseScore));
  });
}

test("the house opens on the answer, with the details closed", async ({ page }) => {
  await open(page, "/house/P021");
  for (const title of ["Stress test", "Flip calculation", "Rental calculation", "Costs we assumed", "Compared with the market", "How the score works", "Sources"]) {
    await expect(disclosure(page, title)).not.toHaveAttribute("open");
  }
  await disclosure(page, "Flip calculation").locator("summary").first().click();
  await expect(disclosure(page, "Flip calculation").getByRole("row", { name: /^Flip profit/ })).toBeVisible();
});

test("the stress test shows what would break the deal and saves nothing", async ({ page }) => {
  await openUnfolded(page, "/house/P021");
  const listing = property("P021");
  const flip = page.getByRole("region", { name: "Flip stress test" });
  const rental = page.getByRole("region", { name: "Rental stress test" });
  await expect(flip.getByRole("row", { name: /^Your current numbers/ })).toContainText(money(answer("P021").flipProfit));
  // Worked out by hand: 25% more repairs is 25% of the repairs less profit.
  await expect(flip.getByRole("row", { name: /^Repairs cost 25% more/ })).toContainText(money(answer("P021").flipProfit - listing.repair_estimate * 0.25));
  // 10% less resale value, of which 7.5% would have gone to selling costs.
  await expect(flip.getByRole("row", { name: /^Sells for 10% less/ })).toContainText(money(answer("P021").flipProfit - listing.arv_estimate * 0.1 * 0.925));
  await expect(rental).toContainText("All of these at once would bring this rental below your minimum.");
  await expect(disclosure(page, "Stress test")).toContainText(/not forecasts/);
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
  await expect(page.getByText("Adjusted", { exact: true })).toHaveCount(0);
  await refresh(page);
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
});

test("the results strip follows the option a value belongs to", async ({ page }) => {
  await open(page, "/house/P021");
  const shown = (name: string) => summary(page).getByRole("radio", { name });
  await expect(shown("Rental")).toBeChecked();
  await box(page, "Resale value").fill("300000");
  await expect(shown("Flip")).toBeChecked();
  await box(page, "Rent").fill("2000");
  await expect(shown("Rental")).toBeChecked();
  // The price matters to both, so it leaves the choice alone.
  await box(page, "Purchase price").fill("150000");
  await expect(shown("Rental")).toBeChecked();
});

test("repairs and holding time change only this house, and beat a later Settings change", async ({ page }) => {
  await openUnfolded(page, "/house/P021");
  await box(page, "Repairs").fill("60000");
  await box(page, "Holding time").fill("8");
  await expect(summary(page)).not.toContainText("$110k");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, "Repairs")).toHaveValue("$60,000");
  await expect(box(page, "Holding time")).toHaveValue("8");
  const changedScore = await page.getByTestId("house-score").innerText();

  await open(page, "/");
  await expect(card(page, "P021")).toContainText("Adjusted");
  await expect(cardScore(page, "P021")).toHaveText(changedScore);
  await expect(page.getByRole("article").filter({ hasText: "Adjusted" })).toHaveCount(1);
  await expect(cardScore(page, "P004")).toHaveText(score(answer("P004").houseScore));

  await openUnfolded(page, "/settings");
  await box(page, "Holding time").fill("3");
  await expectSaved(page);
  await openUnfolded(page, "/house/P021");
  await expect(box(page, "Holding time")).toHaveValue("8");
  await expect(field(page, "Holding time")).toContainText("Settings: 3 months");
  await expect(box(page, "Repairs")).toHaveValue("$60,000");
  await openUnfolded(page, "/house/P004");
  await expect(box(page, "Holding time")).toHaveValue("3");
});

test("every value has a slider and a box that move together", async ({ page }) => {
  await openUnfolded(page, "/house/P021");
  const names = [
    "Purchase price", "Resale value", "Repairs", "Rent", "Buying costs", "Property tax", "Insurance", "Holding time",
    "Selling costs", "Utilities while holding", "Vacancy", "Management", "Maintenance",
  ];
  for (const name of names) {
    const before = await box(page, name).inputValue();
    await slider(page, name).press("ArrowRight");
    await expect(box(page, name)).not.toHaveValue(before);
    expect(await slider(page, name).getAttribute("aria-valuetext")).toContain(await box(page, name).inputValue());
    await expect(field(page, name)).toContainText("Adjusted");
    await expect(field(page, name).getByRole("button", { name: `Reset ${name}` })).toBeVisible();
  }
  await expect(page.getByText("13 values changed on this house")).toBeVisible();
});

test("typing in the box moves the slider and the results", async ({ page }) => {
  await openUnfolded(page, "/house/P021");
  await typeInto(box(page, "Repairs"), "40,000");
  await expect(slider(page, "Repairs")).toHaveAttribute("aria-valuetext", "$40,000");
  await expect(slider(page, "Repairs")).toHaveValue("40000");
  // $13,000 more in repairs is $13,000 less profit.
  await expect(disclosure(page, "Flip calculation").getByRole("row", { name: /^Flip profit/ })).toContainText(money(answer("P021").flipProfit - 13000));
});

const track = (page: Parameters<typeof open>[0], name: string) => field(page, name).locator("[data-slot=slider]");

test("a tap on the slider moves the box", async ({ page, isMobile }) => {
  await open(page, "/house/P021");
  await track(page, "Repairs").scrollIntoViewIfNeeded();
  const area = await track(page, "Repairs").boundingBox();
  if (!area) throw new Error("No slider");
  const point = [area.x + area.width * 0.75, area.y + area.height / 2] as const;
  if (isMobile) await page.touchscreen.tap(...point);
  else await page.mouse.click(...point);
  await expect(box(page, "Repairs")).toHaveValue(/^\$4[0-2],[05]00$/);
});

/** Drags the thumb from one part of the slider to another, both from 0 to 1. */
async function drag(page: Parameters<typeof open>[0], name: string, from: number, to: number) {
  await track(page, name).scrollIntoViewIfNeeded();
  const area = await track(page, name).boundingBox();
  if (!area) throw new Error("No slider");
  // The thumb is 24px wide and stays inside the track.
  const at = (part: number) => area.x + 12 + (area.width - 24) * part;
  const y = area.y + area.height / 2;
  await page.mouse.move(at(from), y);
  await page.mouse.down();
  // One move per frame, like a finger, so the page reacts to each one.
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(at(from + ((to - from) * i) / 10), y);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
  }
  await page.mouse.up();
}
const amount = async (page: Parameters<typeof open>[0], name: string) => Number((await box(page, name).inputValue()).replace(/[$,]/g, ""));

test("dragging the slider moves the box and is saved", async ({ page }) => {
  await open(page, "/house/P021");
  await drag(page, "Repairs", 0.5, 0.25);
  await expect.poll(() => amount(page, "Repairs")).toBeGreaterThanOrEqual(12500);
  expect(await amount(page, "Repairs")).toBeLessThanOrEqual(14500);
  const value = await box(page, "Repairs").inputValue();
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, "Repairs")).toHaveValue(value);
});

test("the slider stays under the finger after a large value was typed", async ({ page }) => {
  await open(page, "/house/P021");
  await box(page, "Purchase price").fill("1000000");
  await drag(page, "Purchase price", 1, 0.8);
  // The thumb started at $1,000,000 at the far end, so 80% of the way is about $800,000.
  expect(await amount(page, "Purchase price")).toBeGreaterThan(700_000);
});

test("Page Up moves a slider by a sensible amount", async ({ page }) => {
  await openUnfolded(page, "/house/P021");
  await slider(page, "Purchase price").press("PageUp");
  // At least one normal step of $1,000.
  expect.soft(await amount(page, "Purchase price")).toBeGreaterThanOrEqual(190_000);
  await slider(page, "Property tax").press("PageUp");
  // Not all the way to the end, which is 2.8%.
  expect.soft(parseFloat(await box(page, "Property tax").inputValue())).toBeLessThan(2.8);
});

test("one value can be reset, then the whole house, and both stay reset", async ({ page }) => {
  await openUnfolded(page, "/house/P021");
  await box(page, "Repairs").fill("50000");
  await box(page, "Rent").fill("3000");
  await box(page, "Holding time").fill("9");
  await expect(field(page, "Repairs")).toContainText("Listing: $27,000");
  await field(page, "Repairs").getByRole("button", { name: "Reset Repairs" }).click();
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
  await expect(box(page, "Rent")).toHaveValue("$3,000");
  await page.getByRole("button", { name: "Reset this house" }).click();
  await expect(box(page, "Rent")).toHaveValue("$3,840");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, "Rent")).toHaveValue("$3,840");
  await expect(box(page, "Holding time")).toHaveValue("5");
  await expect(page.getByTestId("house-score")).toHaveText(score(answer("P021").houseScore));
  await expect(page.getByText("Adjusted", { exact: true })).toHaveCount(0);
});

for (const { text, problem } of [
  { text: "abc", problem: "Enter a number." },
  { text: "", problem: "Enter a number." },
  { text: "9999999999", problem: "Enter $0 to $2,000,000." },
  { text: "-500", problem: "Enter $0 to $2,000,000." },
]) {
  test(`pasting ${JSON.stringify(text)} is explained and changes nothing`, async ({ page }) => {
    await open(page, "/house/P021");
    await box(page, "Repairs").fill(text);
    await expect(page.getByRole("alert").filter({ hasText: problem })).toBeVisible();
    await expect(box(page, "Repairs")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("house-score")).toHaveText("97");
    await box(page, "Repairs").blur();
    await expect(box(page, "Repairs")).toHaveValue("$27,000");
    await expect(field(page, "Repairs")).not.toContainText("Adjusted");
  });
}

test("typing a rejected number does not save the part before it went wrong", async ({ page }) => {
  await open(page, "/house/P021");
  await typeInto(box(page, "Purchase price"), "99999999");
  await expect(page.getByRole("alert").filter({ hasText: "Enter $1,000 to $5,000,000." })).toBeVisible();
  await box(page, "Purchase price").blur();
  await expect(box(page, "Purchase price")).toHaveValue("$189,000");
});

test('typing "30k" never becomes $30', async ({ page }) => {
  await open(page, "/house/P021");
  await typeInto(box(page, "Repairs"), "30k");
  await box(page, "Repairs").blur();
  // Either refused, or understood as thousands.
  await expect(box(page, "Repairs")).toHaveValue(/^\$(27|30),000$/);
});

test("flags say what to check, and that the limits are our own call", async ({ page }) => {
  await open(page, "/house/P021");
  const flags = page.getByRole("region", { name: "Verify first" });
  await expect(flags).toContainText("Check the resale value and the repairs");
  await expect(flags).toContainText("Check the rent");
  await expect(flags).toContainText("Marked New after 46 days listed");
  // SCORING.md, "Assumptions to label in the app": the 40% and 11% flag levels are judgment calls.
  await flags.getByText("Where these limits come from").click();
  await expect(flags).toContainText("our own judgment calls");
  await flags.getByRole("link", { name: "Change the levels for high returns" }).click();
  await expect(page).toHaveURL(/\/settings#warnings$/);
  await expect(box(page, "Flip warning level")).toBeInViewport();
});

test("an unknown house and an unknown page say so and lead back", async ({ page }) => {
  await open(page, "/house/NOPE");
  await expect(page.getByRole("heading", { level: 1, name: "We can't find that house" })).toBeVisible();
  const response = await open(page, "/nope");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "We can't find that page" })).toBeVisible();
  await page.getByRole("link", { name: "See all deals" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
});
