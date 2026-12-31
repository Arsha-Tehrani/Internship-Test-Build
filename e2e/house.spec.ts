import { expect, type Page } from "@playwright/test";
import {
  answer, box, card, cardScore, disclosure, expectSaved, field, measure, money, open, openUnfolded, percent, property, refresh, score, slider, summary, test,
  typeInto, unfold,
} from "./helpers";

const LABELS: Record<string, string> = { both: "Qualifies both ways", flip: "Qualifies as a flip", rental: "Qualifies as a rental", neither: "Below minimum" };

async function tab(page: Page, name: "Overview" | "Analysis" | "Assumptions", expand = true) {
  const target = page.getByRole("tab", { name, exact: true });
  await target.click();
  await expect(target).toHaveAttribute("aria-selected", "true");
  if (expand) await unfold(page);
}

async function edit(page: Page, id = "P021") {
  await open(page, `/house/${id}`);
  await tab(page, "Assumptions");
}

const action = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function apply(page: Page) {
  await action(page, "Apply changes").click();
  await expectSaved(page);
}

// P010 loses money as a flip, P026 misses both narrowly, P027 rental only.
for (const id of ["P021", "P010", "P026", "P027"]) {
  test(`${id} shows the numbers from the answer key`, async ({ page }) => {
    const a = answer(id);
    const listing = property(id);
    await openUnfolded(page, `/house/${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(listing.address);
    await expect(page.getByTestId("house-score")).toHaveText(score(a.houseScore));
    await expect(page.getByRole("main")).toContainText(LABELS[a.label]);
    await expect(page.getByRole("main")).toContainText(`${listing.days_listed} ${listing.days_listed === 1 ? "day" : "days"} listed`);

    const overview = page.getByRole("main");
    for (const value of [a.flipProfit, a.rentalProfit, a.flipCashIn, a.rentalCashIn, listing.list_price]) {
      await expect(overview).toContainText(money(value));
    }
    for (const rate of [a.flipReturn, a.rentalReturn]) await expect(overview).toContainText(percent(rate));
    await expect(overview).toContainText(money(a.rentalProfit / 12));
    await expect(page.getByRole("heading", { name: "Recommended strategy" })).toBeVisible();
    await tab(page, "Analysis");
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

    const offer = page.getByRole("region", { name: /Maximum (qualifying )?purchase price/i });
    await expect(measure(offer, "As a flip")).toHaveText(money(Math.floor(a.maxOfferFlip)));
    await expect(measure(offer, "As a rental")).toHaveText(money(Math.floor(a.maxOfferRental)));
    await expect(offer).toContainText(`Asking price ${money(listing.list_price)}`);
    const below = listing.list_price - Math.floor(a.maxOfferFlip);
    if (below > 0) await expect(offer).toContainText(`${money(below)} (${percent(below / listing.list_price)}) below asking`);

    const market = page.getByRole("main");
    await expect(measure(market, "Flip market score")).toHaveText(score(a.flipMarketScore));
    await expect(measure(market, "Rental market score")).toHaveText(score(a.rentalMarketScore));
    await expect(measure(market, "Flip adjusted")).toHaveText(a.flipScore.toFixed(2));
    await expect(measure(market, "Rental adjusted")).toHaveText(a.rentalScore.toFixed(2));
    await expect(market).toContainText(`Combined house score · ${a.houseScore.toFixed(2)}`);
  });
}

test("the house opens on the answer, with the details closed", async ({ page }) => {
  await open(page, "/house/P021");
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  await expect(box(page, "Repairs")).toBeHidden();
  await tab(page, "Analysis", false);
  for (const title of ["Stress testing", "Flip calculation", "Rental calculation"]) {
    await expect(disclosure(page, title)).not.toHaveAttribute("open");
  }
  await disclosure(page, "Flip calculation").locator("summary").first().click();
  await expect(disclosure(page, "Flip calculation").getByRole("row", { name: /^Flip profit/ })).toBeVisible();
});

test("the stress test shows what would break the deal and saves nothing", async ({ page }) => {
  await open(page, "/house/P021");
  await tab(page, "Analysis");
  const listing = property("P021");
  const flip = page.getByRole("region", { name: "Flip stress test" });
  const rental = page.getByRole("region", { name: "Rental stress test" });
  await expect(flip.getByRole("row", { name: /^Your current numbers/ })).toContainText(money(answer("P021").flipProfit));
  // Worked out by hand: 25% more repairs is 25% of the repairs less profit.
  await expect(flip.getByRole("row", { name: /^Repairs cost 25% more/ })).toContainText(money(answer("P021").flipProfit - listing.repair_estimate * 0.25));
  // 10% less resale value, of which 7.5% would have gone to selling costs.
  await expect(flip.getByRole("row", { name: /^Sells for 10% less/ })).toContainText(money(answer("P021").flipProfit - listing.arv_estimate * 0.1 * 0.925));
  await expect(rental.getByRole("row", { name: /^Your current numbers/ })).toContainText(money(answer("P021").rentalProfit));
  await expect(rental.getByRole("row", { name: /^All of these at once/ })).toBeVisible();
  await expect(disclosure(page, "Stress testing")).toContainText("20% of the adjusted score");
  await tab(page, "Assumptions");
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
  await expect(page.getByText("Adjusted", { exact: true })).toHaveCount(0);
  await refresh(page);
  await tab(page, "Assumptions");
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
});

test("the results strip follows the option a value belongs to", async ({ page }) => {
  await edit(page);
  const shown = (name: string) => summary(page).getByRole("radio", { name });
  await expect(summary(page)).toBeVisible();
  await box(page, "Resale value").fill("300000");
  await expect(shown("Flip")).toBeChecked();
  await box(page, "Rent").fill("2000");
  await expect(shown("Rental")).toBeChecked();
  // The price matters to both, so it leaves the choice alone.
  await box(page, "Assumed purchase price").fill("150000");
  await expect(shown("Rental")).toBeChecked();
});

test("repairs and holding time change only this house, and beat a later Settings change", async ({ page }) => {
  await edit(page);
  await box(page, "Repairs").fill("60000");
  await box(page, "Holding time").fill("8");
  const houseScore = page.getByTestId("house-score");
  await expect(houseScore).not.toHaveText(score(answer("P021").houseScore));
  const changedScore = await houseScore.innerText();
  await apply(page);
  await refresh(page);
  await tab(page, "Assumptions");
  await expect(box(page, "Repairs")).toHaveValue("$60,000");
  await expect(box(page, "Holding time")).toHaveValue("8");
  await expect(houseScore).toHaveText(changedScore);

  await open(page, "/");
  await expect(card(page, "P021")).toContainText("Adjusted");
  await expect(card(page, "P021")).toContainText("Flip profit $74,346");
  await expect(page.getByRole("article").filter({ hasText: "Adjusted" })).toHaveCount(1);
  await expect(cardScore(page, "P004")).toHaveText(score(answer("P004").houseScore));

  await openUnfolded(page, "/settings");
  await box(page, "Holding time").fill("3");
  await expectSaved(page);
  await edit(page);
  await expect(box(page, "Holding time")).toHaveValue("8");
  await expect(field(page, "Holding time")).toContainText(/settings: 3 months/i);
  await expect(box(page, "Repairs")).toHaveValue("$60,000");
  await edit(page, "P004");
  await expect(box(page, "Holding time")).toHaveValue("3");
  await edit(page);
  await action(page, "Reset property").click();
  await apply(page);
  await refresh(page);
  await tab(page, "Assumptions");
  await expect(box(page, "Holding time")).toHaveValue("3");
});

test("every value has a slider and a box that move together", async ({ page }) => {
  await edit(page);
  const names = [
    "Assumed purchase price", "Resale value", "Repairs", "Rent", "Buying costs", "Property tax", "Insurance", "Holding time",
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
  await expect(action(page, "Apply changes")).toBeEnabled();
});

test("typing in the box moves the slider and the results", async ({ page }) => {
  await edit(page);
  await typeInto(box(page, "Repairs"), "40,000");
  await expect(slider(page, "Repairs")).toHaveAttribute("aria-valuetext", "$40,000");
  await expect(slider(page, "Repairs")).toHaveValue("40000");
  await tab(page, "Analysis");
  // $13,000 more in repairs is $13,000 less profit.
  await expect(disclosure(page, "Flip calculation").getByRole("row", { name: /^Flip profit/ })).toContainText(money(answer("P021").flipProfit - 13000));
});

const track = (page: Parameters<typeof open>[0], name: string) => field(page, name).locator("[data-slot=slider]");

test("a touch alone leaves the slider unchanged while a mouse click sets it", async ({ page, isMobile }) => {
  await edit(page);
  await track(page, "Repairs").scrollIntoViewIfNeeded();
  const area = await track(page, "Repairs").boundingBox();
  if (!area) throw new Error("No slider");
  const point = [area.x + area.width * 0.75, area.y + area.height / 2] as const;
  if (isMobile) {
    await page.touchscreen.tap(...point);
    await expect(box(page, "Repairs")).toHaveValue("$27,000");
    await expect(action(page, "Apply changes")).toBeHidden();
    return;
  }
  await page.mouse.click(...point);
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
  await edit(page);
  await drag(page, "Repairs", 0.5, 0.25);
  await expect.poll(() => amount(page, "Repairs")).toBeGreaterThanOrEqual(12500);
  expect(await amount(page, "Repairs")).toBeLessThanOrEqual(14500);
  const value = await box(page, "Repairs").inputValue();
  await apply(page);
  await refresh(page);
  await tab(page, "Assumptions");
  await expect(box(page, "Repairs")).toHaveValue(value);
});

test("the slider stays under the finger after a large value was typed", async ({ page }) => {
  await edit(page);
  await box(page, "Assumed purchase price").fill("1000000");
  await drag(page, "Assumed purchase price", 1, 0.8);
  // The thumb started at $1,000,000 at the far end, so 80% of the way is about $800,000.
  expect(await amount(page, "Assumed purchase price")).toBeGreaterThan(700_000);
});

test("Page Up moves a slider by a sensible amount", async ({ page }) => {
  await edit(page);
  await slider(page, "Assumed purchase price").press("PageUp");
  // At least one normal step of $1,000.
  expect.soft(await amount(page, "Assumed purchase price")).toBeGreaterThanOrEqual(190_000);
  await slider(page, "Property tax").press("PageUp");
  // Not all the way to the end, which is 2.8%.
  expect.soft(parseFloat(await box(page, "Property tax").inputValue())).toBeLessThan(2.8);
});

test("one value can be reset, then the whole house, and both stay reset", async ({ page }) => {
  await edit(page);
  await box(page, "Repairs").fill("50000");
  await box(page, "Rent").fill("3000");
  await box(page, "Holding time").fill("9");
  await apply(page);
  await expect(field(page, "Repairs")).toContainText("$27,000");
  await field(page, "Repairs").getByRole("button", { name: "Reset Repairs" }).click();
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
  await apply(page);
  await refresh(page);
  await tab(page, "Assumptions");
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
  await expect(box(page, "Rent")).toHaveValue("$3,000");
  await page.getByRole("button", { name: "Reset property" }).click();
  await expect(box(page, "Rent")).toHaveValue("$3,840");
  await apply(page);
  await refresh(page);
  await tab(page, "Assumptions");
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
    await edit(page);
    await box(page, "Repairs").fill(text);
    await expect(page.getByRole("alert").filter({ hasText: problem })).toBeVisible();
    await expect(box(page, "Repairs")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByTestId("house-score")).toHaveText(score(answer("P021").houseScore));
    await expect(action(page, "Apply changes")).toBeDisabled();
    await action(page, "Discard changes").click();
    await expect(box(page, "Repairs")).toHaveValue("$27,000");
    await expect(field(page, "Repairs")).not.toContainText("Adjusted");
  });
}

test("typing a rejected number does not save the part before it went wrong", async ({ page }) => {
  await edit(page);
  await typeInto(box(page, "Assumed purchase price"), "99999999");
  await expect(page.getByRole("alert").filter({ hasText: "Enter $1,000 to $5,000,000." })).toBeVisible();
  await expect(action(page, "Apply changes")).toBeDisabled();
  await action(page, "Discard changes").click();
  await expect(box(page, "Assumed purchase price")).toHaveValue("$189,000");
});

test("clearing a box with Backspace keeps the value from before, also after the other editor opens and closes", async ({ page }) => {
  await edit(page);
  const repairs = box(page, "Repairs");
  await repairs.click();
  await repairs.press("End");
  for (let i = 0; i < 8; i++) await repairs.press("Backspace");
  await expect(repairs).toHaveValue("");
  await expect(action(page, "Apply changes")).toBeDisabled();
  await tab(page, "Overview");
  const opener = page.getByRole("button", { name: "Edit Repairs" });
  await expect(opener).toContainText("$27,000");
  await opener.click();
  await page.keyboard.press("Escape");
  await expect(opener).toContainText("$27,000");
  await expect(action(page, "Apply changes")).toBeHidden();
  await tab(page, "Assumptions");
  await expect(repairs).toHaveValue("$27,000");
});

test("amounts in the calculations never break in the middle of a number", async ({ page }) => {
  await open(page, "/house/P021");
  await tab(page, "Analysis");
  await unfold(page);
  const broken = await page.locator("main td").evaluateAll((cells) => cells.flatMap((cell) => {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
    const found: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      if (/\d/.test(node.textContent ?? "") && new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(node.textContent ?? "");
    }
    return found;
  }));
  expect(broken).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('typing "30k" never becomes $30', async ({ page }) => {
  await edit(page);
  await typeInto(box(page, "Repairs"), "30k");
  await expect(box(page, "Repairs")).not.toHaveValue("$30");
  await action(page, "Discard changes").click();
  // Discard also clears any invalid text.
  await expect(box(page, "Repairs")).toHaveValue("$27,000");
});

test("Overview identifies listing and financial assumptions to verify", async ({ page }) => {
  await open(page, "/house/P021");
  const flags = page.locator("section").filter({ has: page.getByRole("heading", { name: "Verify first" }) });
  await expect(flags).toContainText("Check the resale value and the repairs");
  await expect(flags).toContainText("Check the rent");
  await expect(flags).toContainText("Marked New after 46 days listed");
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

test("inline price, repairs and rent share one preview, discard and reset restore the baseline", async ({ page, browserName, isMobile }) => {
  await open(page, "/house/P021");
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/houses/") && request.method() !== "GET") writes.push(request.url());
  });
  const overview = page.getByRole("main");
  const baseline = answer("P021");
  const originalRank = await overview.getByText(/Rank #\d+.*House score/).innerText();
  const assertOriginal = async () => {
    await expect(overview.getByText(/Rank #\d+.*House score/)).toHaveText(originalRank);
    await expect(page.getByTestId("house-score")).toHaveText(score(baseline.houseScore));
    for (const value of [baseline.flipProfit, baseline.rentalProfit, baseline.flipCashIn, baseline.rentalCashIn]) {
      await expect(overview).toContainText(money(value));
    }
    for (const value of [baseline.flipReturn, baseline.rentalReturn]) await expect(overview).toContainText(percent(value));
  };
  await assertOriginal();
  const price = box(page, "Assumed purchase price");
  const repairs = box(page, "Repairs");
  const rent = box(page, "Rent");
  const checkFields = async (adjusted: boolean) => {
    await expect(price).toHaveValue(adjusted ? "$100,000" : "$189,000");
    await expect(repairs).toHaveValue(adjusted ? "$35,000" : "$27,000");
    await expect(rent).toHaveValue(adjusted ? "$2,500" : "$3,840");
  };
  for (const commit of [false, true]) {
    await action(page, "Edit assumed purchase price").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill("100000");
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(overview).toContainText("$189,000");
    await expect(overview).toContainText("$100,000");
    await expect(overview).toContainText("$89,000");
    await expect(overview).toContainText("47.1%");
    await tab(page, "Assumptions");
    await expect(price).toHaveValue("$100,000");
    await repairs.fill("35000");
    await rent.fill("2500");
    await rent.press("Enter");
    await repairs.hover();
    await repairs.focus();
    if (isMobile && browserName === "webkit") await page.evaluate(() => window.scrollBy(0, 450));
    else await page.mouse.wheel(0, 450);
    await repairs.blur();
    await checkFields(true);
    await tab(page, "Analysis");
    const flip = disclosure(page, "Flip calculation");
    await expect(flip).toContainText("$35,000");
    await expect(flip).not.toContainText(money(baseline.flipProfit));
    await expect(disclosure(page, "Rental calculation")).toContainText("$30,000");
    await tab(page, "Assumptions");
    await checkFields(true);
    expect(writes).toHaveLength(0);
    if (commit) {
      await apply(page);
      await refresh(page);
      await tab(page, "Assumptions");
      await checkFields(true);
      await action(page, "Reset property").click();
      await checkFields(false);
      await action(page, "Discard changes").click();
      await checkFields(true);
      await action(page, "Reset property").click();
      await apply(page);
      await refresh(page);
      await tab(page, "Assumptions");
    } else {
      await action(page, "Discard changes").click();
    }
    await checkFields(false);
    await expect(action(page, "Apply changes")).toBeHidden();
    await tab(page, "Overview", false);
    await assertOriginal();
  }
});

for (const choice of ["Discard changes", "Apply changes"]) {
  test(`leaving a draft permits continued editing then ${choice}`, async ({ page }) => {
    await edit(page);
    await box(page, "Repairs").fill("52000");
    const leave = page.getByRole("link", { name: "All deals" });
    const dialog = page.getByRole("dialog");
    await leave.click();
    await dialog.getByRole("button", { name: "Continue editing" }).click();
    await expect(box(page, "Repairs")).toHaveValue("$52,000");
    await leave.click();
    await dialog.getByRole("button", { name: choice }).click();
    await expect(page).toHaveURL(/\/$/);
    if (choice === "Apply changes") await expectSaved(page);
    await edit(page, "P004");
    await expect(box(page, "Repairs")).toHaveValue(money(property("P004").repair_estimate));
    await edit(page);
    await expect(box(page, "Repairs")).toHaveValue(choice === "Apply changes" ? "$52,000" : "$27,000");
  });
}
