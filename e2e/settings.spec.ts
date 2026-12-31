import { expect, type Page } from "@playwright/test";
import {
  answer, answerKey, box, card, cardScore, disclosure, expectIds, expectSaved, field, idsIn, isPending, measure, open, openUnfolded, overview, pinned,
  refresh, score, scoreFor, test, unfold,
} from "./helpers";

const FLIP = "Minimum flip ROI";
const APPRECIATION = "Expected annual appreciation";
const ALTERNATIVE = "Alternative annual reinvestment return";
const TOLERANCE = "Strategy decision tolerance";
const FLIP_P = 0.9583180505978206;
const RENTAL_P = 2.960909192485572;

// Combined downside returns from scripts/make_expected.py before scoring.
const flipDown = { P021: 0.29431342797997273, P004: 0.19074157592938593, P026: -0.06101821639351412 };
const adjusted = (normal: number, downside: number, minimum: number, exponent: number) =>
  0.8 * scoreFor(normal, minimum, exponent) + 0.2 * scoreFor(downside, minimum, exponent);

async function openAnalysis(page: Page, id: string) {
  await open(page, `/house/${id}`);
  await page.getByRole("tab", { name: "Analysis" }).click();
  await unfold(page);
  return disclosure(page, "Property score breakdown");
}

const RENTAL = "Minimum annual rental return";

test("the two minimums come first and everything else is closed", async ({ page }) => {
  await open(page, "/settings");
  await expect(page.getByRole("textbox")).toHaveCount(2);
  await expect(box(page, FLIP)).toBeInViewport();
  await expect(box(page, RENTAL)).toBeInViewport();
  await expect(page.locator("main details[open]")).toHaveCount(0);
  await disclosure(page, "Rental expenses").locator("summary").click();
  await expect(box(page, "Vacancy")).toBeVisible();
});

test("the minimums and financial assumptions are reachable on the first phone screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await open(page, "/settings");
  await expect(disclosure(page, "Rental expenses").locator("summary")).toBeInViewport();
  await expect(page.locator("main").getByRole("heading", { level: 2 })).toHaveCount(7);
  const height = await page.locator("main").evaluate((main) => main.firstElementChild!.getBoundingClientRect().height);
  expect(height).toBeLessThan(900);
});

test("changing a minimum changes the scores and what qualifies, and survives a refresh", async ({ page }) => {
  await open(page, "/settings");
  await expect(page.getByText("12 of 25 available houses qualify.")).toBeVisible();
  await box(page, FLIP).fill("20");
  const qualify = answerKey.filter((a) => !isPending(a.id) && (a.flipReturn >= 0.2 || a.rentalReturn >= 0.08)).length;
  await expect(page.getByText(`${qualify} of 25 available houses qualify.`)).toBeVisible();
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, FLIP)).toHaveValue("20%");
  await open(page, "/");
  await expect(overview(page)).toContainText(`${qualify} of 25 available properties qualify`);
  for (const id of ["P021", "P004", "P026"] as const) {
    const { flipReturn, rentalScore } = answer(id);
    const flip = adjusted(flipReturn, flipDown[id], 0.2, FLIP_P);
    const [high, low] = [Math.max(flip, rentalScore), Math.min(flip, rentalScore)];
    const how = await openAnalysis(page, id);
    await expect(how).toContainText(`Combined house score · ${(high + (0.3 * (100 - high) * low) / 100).toFixed(2)}`);
    await expect(measure(how, "Flip adjusted")).toHaveText(flip.toFixed(2));
  }
});

test("with the backup plan at 0 the house score is the better score", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await box(page, "How much a backup plan matters").fill("0");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, "How much a backup plan matters")).toHaveValue("0");
  for (const id of ["P021", "P023", "P011"]) {
    await open(page, `/house/${id}`);
    await expect(page.getByTestId("house-score")).toHaveText(score(Math.max(answer(id).flipScore, answer(id).rentalScore)));
  }
});

test("a state's tax only changes houses in that state", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await box(page, "Property tax, Texas").fill("5");
  await expectSaved(page);
  await open(page, "/house/P021");
  await expect(page.getByTestId("house-score")).not.toHaveText(score(answer("P021").houseScore));
  await open(page, "/house/P023");
  await expect(page.getByTestId("house-score")).toHaveText(score(answer("P023").houseScore));
});

test("market benchmarks change the market score and never the ranking", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await box(page, "Typical flip return").fill("20");
  await expectSaved(page);
  await openAnalysis(page, "P004");
  await expect(measure(disclosure(page, "Market comparison"), "Flip market score")).toHaveText(score(scoreFor(answer("P004").flipReturn, 0.2, FLIP_P)));
  await expect(measure(disclosure(page, "Property score breakdown"), "Flip adjusted")).toHaveText(answer("P004").flipScore.toFixed(2));
  await open(page, "/");
  await expectIds(pinned(page), ["P023", "P021", "P004"]);
});

test("recommendation settings persist and change strategy independently of ranking", async ({ page }) => {
  await openUnfolded(page, "/");
  const order = await idsIn(page);
  await expect(card(page, "P021")).toContainText("Both competitive");
  for (const [setting, value, expected] of [
    [APPRECIATION, "8", "Rental preferred"],
    [ALTERNATIVE, "20", "Flip preferred"],
    [TOLERANCE, "5", "Both competitive"],
  ]) {
    await openUnfolded(page, "/settings");
    await box(page, setting).fill(value);
    await expectSaved(page);
    await openUnfolded(page, "/");
    await expect(card(page, "P021")).toContainText(expected);
    await expect(cardScore(page, "P021")).toHaveText(score(answer("P021").houseScore));
    await expect(overview(page)).toContainText("12 of 25 available properties qualify");
    await expectIds(page, order);
  }
  await openUnfolded(page, "/settings");
  await expect(box(page, APPRECIATION)).toHaveValue("8%");
  await expect(box(page, ALTERNATIVE)).toHaveValue("20%");
  await expect(box(page, TOLERANCE)).toHaveValue("5%");
  await box(page, APPRECIATION).fill("-2");
  await box(page, APPRECIATION).blur();
  await expect(box(page, APPRECIATION)).toHaveValue("-2%");
  await page.getByRole("button", { name: "Restore all defaults" }).click();
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, APPRECIATION)).toHaveValue("3%");
  await expect(box(page, ALTERNATIVE)).toHaveValue("10%");
  await expect(box(page, TOLERANCE)).toHaveValue("2%");
});

test("a warning level changes the flags and nothing else", async ({ page }) => {
  await open(page, "/");
  const before = await idsIn(page);
  await expect(card(page, "P004")).not.toContainText("Unusually high flip return");
  await openUnfolded(page, "/settings");
  await box(page, "Flip warning level").fill("30");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, "Flip warning level")).toHaveValue("30%");
  await open(page, "/");
  await expect(card(page, "P004")).toContainText("Unusually high flip return");
  expect(await idsIn(page)).toEqual(before);
  await expect(overview(page)).toContainText("12 of 25 available properties qualify");
  await expect(cardScore(page, "P004")).toHaveText(score(answer("P004").houseScore));
  await open(page, "/house/P004");
  await expect(page.getByRole("region", { name: "Verify first" })).toContainText("37.5% is over your 30% warning level");
});

test("a warning level under the minimum is pointed out", async ({ page }) => {
  await openUnfolded(page, "/settings");
  const note = field(page, "Rental warning level").getByText(/This is under your/);
  await expect(note).toHaveCount(0);
  await box(page, "Rental warning level").fill("6");
  await expect(note).toBeVisible();
  await box(page, "Rental warning level").fill("9");
  await expect(note).toHaveCount(0);
});

test("one setting can be reset, and it stays reset", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await box(page, FLIP).fill("15");
  await box(page, "Vacancy").fill("9");
  await expect(field(page, FLIP)).toContainText("Changed. Default: 10%");
  await expect(disclosure(page, "Rental expenses").locator("summary")).toContainText("1 changed");
  await field(page, FLIP).getByRole("button", { name: `Reset ${FLIP}` }).click();
  await expect(box(page, FLIP)).toHaveValue("10%");
  await expect(field(page, FLIP)).not.toContainText("Changed");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, FLIP)).toHaveValue("10%");
  await expect(box(page, "Vacancy")).toHaveValue("9%");
});

test("restoring every default works, stays, and leaves house changes alone", async ({ page }) => {
  await open(page, "/house/P021");
  await page.getByRole("tab", { name: "Assumptions" }).click();
  await unfold(page);
  await box(page, "Repairs").fill("50000");
  await page.getByRole("button", { name: "Apply changes" }).click();
  await expectSaved(page);
  await openUnfolded(page, "/settings");
  const restore = page.getByRole("button", { name: "Restore all defaults" });
  await expect(restore).toBeDisabled();
  await box(page, RENTAL).fill("6");
  await box(page, "Insurance, Texas").fill("9000");
  await expect(disclosure(page, "Restore defaults").getByRole("status")).toHaveText("2 changed");
  await restore.click();
  await expect(box(page, RENTAL)).toHaveValue("8%");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, RENTAL)).toHaveValue("8%");
  await expect(box(page, "Insurance, Texas")).toHaveValue("$4,582");
  await open(page, "/house/P021");
  await page.getByRole("tab", { name: "Assumptions" }).click();
  await unfold(page);
  await expect(box(page, "Repairs")).toHaveValue("$50,000");
});

test("undo brings the settings back after a full reset", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await box(page, RENTAL).fill("6");
  await page.getByRole("button", { name: "Restore all defaults" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box(page, RENTAL)).toHaveValue("6%");
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, RENTAL)).toHaveValue("6%");
});

test("every setting explains itself, with its default and a source or 'Our assumption'", async ({ page }) => {
  await openUnfolded(page, "/settings");
  const names = [
    FLIP, RENTAL, APPRECIATION, ALTERNATIVE, TOLERANCE, "How much a backup plan matters", "Buying costs", "Selling costs", "Holding time", "Utilities while holding", "Vacancy", "Management",
    "Maintenance", "Property tax, Texas", "Insurance, Texas", "Flip warning level", "Rental warning level", "Typical flip return", "Typical rental return",
  ];
  await expect(page.getByRole("textbox")).toHaveCount(names.length);
  for (const name of names) {
    const about = field(page, name).getByRole("button", { name: `About ${name}` });
    await expect(field(page, name).getByText(/^Default:/)).toBeHidden();
    await about.click();
    await expect(about).toHaveAttribute("aria-expanded", "true");
    await expect(field(page, name).getByText(/^Default:/)).toBeVisible();
    await expect(field(page, name).getByRole("link").or(field(page, name).getByText("Our assumption")).first()).toBeVisible();
  }
  // Exact numbers only here. Sliders stay on the house page, where dragging is for trying things out.
  await expect(page.locator("main [data-slot=slider]")).toHaveCount(0);
});

test("each state has its own tax and insurance", async ({ page }) => {
  await openUnfolded(page, "/settings");
  const states = { Texas: ["1.4%", "$4,582"], Georgia: ["0.79%", "$2,301"], Tennessee: ["0.49%", "$3,198"], Indiana: ["0.76%", "$2,869"], Missouri: ["0.89%", "$3,783"] };
  for (const [state, [tax, insurance]] of Object.entries(states)) {
    await page.getByRole("tab", { name: state }).click();
    await expect(box(page, `Property tax, ${state}`)).toHaveValue(tax);
    await expect(box(page, `Insurance, ${state}`)).toHaveValue(insurance);
  }
});

const scoringModel = (page: Page) => disclosure(page, "Scoring model");
const curveLock = (page: Page) => page.getByRole("switch", { name: "Lock the score curves" });
const areYouSure = (page: Page) => page.getByRole("alertdialog", { name: "Are you sure you want to change these?" });

async function unlockCurves(page: Page) {
  await curveLock(page).click();
  await areYouSure(page).getByRole("button", { name: "Yes, unlock" }).click();
  await expect(areYouSure(page)).toHaveCount(0);
  await expect(curveLock(page)).not.toBeChecked();
}

test("the two curve values are shown and explained but start locked", async ({ page }) => {
  await openUnfolded(page, "/settings");
  const model = scoringModel(page);
  await expect(curveLock(page)).toBeChecked();
  await expect(measure(model, "Flip sensitivity")).toHaveText(`Locked at ${FLIP_P}`);
  await expect(measure(model, "Rental sensitivity")).toHaveText(`Locked at ${RENTAL_P}`);
  // Only the backup plan can be typed in, and only the chart has a slider.
  await expect(model.getByRole("textbox")).toHaveCount(1);
  await expect(model.getByRole("slider")).toHaveCount(1);
});

test("turning the lock off asks first, and saying no keeps it locked", async ({ page }) => {
  await openUnfolded(page, "/settings");
  for (const sayNo of [() => areYouSure(page).getByRole("button", { name: "Keep locked" }).click(), () => page.keyboard.press("Escape")]) {
    await curveLock(page).click();
    await expect(areYouSure(page)).toBeVisible();
    // Still locked behind the question.
    await expect(box(page, "Flip sensitivity")).toHaveCount(0);
    await sayNo();
    await expect(areYouSure(page)).toHaveCount(0);
    await expect(curveLock(page)).toBeChecked();
    await expect(curveLock(page)).toBeFocused();
    await expect(box(page, "Flip sensitivity")).toHaveCount(0);
  }
});

test("tapping the name works like tapping the switch", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await page.getByText("Lock the score curves", { exact: true }).click();
  await expect(areYouSure(page)).toBeVisible();
});

test("a tap next to the question doesn't answer it", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await curveLock(page).click();
  await expect(areYouSure(page)).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(areYouSure(page)).toBeVisible();
  await expect(box(page, "Flip sensitivity")).toHaveCount(0);
});

test("the lock works with only a keyboard, and starts on the safe answer", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop only.");
  await openUnfolded(page, "/settings");
  await curveLock(page).focus();
  await page.keyboard.press("Space");
  await expect(areYouSure(page).getByRole("button", { name: "Keep locked" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(curveLock(page)).not.toBeChecked();
  await expect(curveLock(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(curveLock(page)).toBeChecked();
});

test("unlocked curves change the scores but not what qualifies, and lock again in one tap", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await unlockCurves(page);
  const model = scoringModel(page);
  await model.getByRole("slider").fill("2");
  await box(page, "Flip sensitivity").fill("1.5");
  await box(page, "Rental sensitivity").fill("2");
  // The chart follows while she types.
  await expect(model.getByText(/^scores/)).toHaveText([`scores ${score(scoreFor(2, 1, 1.5))}`, `scores ${score(scoreFor(2, 1, 2))}`]);
  await expect(page.getByText("12 of 25 available houses qualify.")).toBeVisible();

  // No question this time, and the new values stay.
  await curveLock(page).click();
  await expect(curveLock(page)).toBeChecked();
  await expect(areYouSure(page)).toHaveCount(0);
  await expect(measure(model, "Flip sensitivity")).toHaveText("Locked at 1.5");
  await expect(measure(model, "Rental sensitivity")).toHaveText("Locked at 2");
  await expect(model.getByText(`Changed. Default: ${FLIP_P}`)).toBeVisible();
  await expect(model.locator("summary").first()).toContainText("2 changed");
  await expectSaved(page);

  // Saved, and worked out by the test itself with the formula in SCORING.md.
  const { flipReturn, rentalReturn } = answer("P004");
  const flip = adjusted(flipReturn, flipDown.P004, 0.1, 1.5);
  const rental = adjusted(rentalReturn, 0.05868476581769043, 0.08, 2);
  const [high, low] = [Math.max(flip, rental), Math.min(flip, rental)];
  const how = await openAnalysis(page, "P004");
  await expect(measure(how, "Flip adjusted")).toHaveText(flip.toFixed(2));
  await expect(measure(how, "Rental adjusted")).toHaveText(rental.toFixed(2));
  await expect(how).toContainText(`Combined house score · ${(high + (0.3 * (100 - high) * low) / 100).toFixed(2)}`);
  await expect(how).toContainText("exponent 1.5");
  await expect(how).toContainText("exponent 2");
});

test("leaving the page or a refresh locks the curves again and keeps the values", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await unlockCurves(page);
  await box(page, "Flip sensitivity").fill("1");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(curveLock(page)).toBeChecked();
  await expect(measure(scoringModel(page), "Flip sensitivity")).toHaveText("Locked at 1");

  await unlockCurves(page);
  await page.getByRole("link", { name: "Deals" }).first().click();
  await expect(overview(page)).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await unfold(page);
  await expect(curveLock(page)).toBeChecked();
});

test("a curve value that would break the scores is refused, and reset brings ours back", async ({ page }) => {
  await openUnfolded(page, "/settings");
  await unlockCurves(page);
  const flip = field(page, "Flip sensitivity");
  for (const [text, problem] of [["0", "Enter 0.25 to 2."], ["9", "Enter 0.25 to 2."], ["-1", "Enter 0.25 to 2."], ["abc", "Enter a number."]]) {
    await box(page, "Flip sensitivity").fill(text);
    await expect(flip.getByRole("alert")).toHaveText(problem);
  }
  await box(page, "Flip sensitivity").blur();
  await expect(box(page, "Flip sensitivity")).toHaveValue(String(FLIP_P));
  await box(page, "Flip sensitivity").fill("1.2");
  await flip.getByRole("button", { name: "Reset Flip sensitivity" }).click();
  await expect(box(page, "Flip sensitivity")).toHaveValue(String(FLIP_P));

  // Restoring everything works while locked too, because it only goes back to our values.
  await box(page, "Rental sensitivity").fill("5");
  await curveLock(page).click();
  await page.getByRole("button", { name: "Restore all defaults" }).click();
  await expect(measure(scoringModel(page), "Rental sensitivity")).toHaveText(`Locked at ${RENTAL_P}`);
});

test("the score chart reads out real scores, by keyboard, pointer and table", async ({ page, isMobile }) => {
  await openUnfolded(page, "/settings");
  const model = disclosure(page, "Scoring model");
  const slider = model.getByRole("slider");
  const says = (ratio: number) => [`scores ${score(scoreFor(ratio, 1, FLIP_P))}`, `scores ${score(scoreFor(ratio, 1, RENTAL_P))}`];
  await slider.fill("1");
  await expect(model.getByText(/^scores/)).toHaveText(["scores 50", "scores 50"]);
  await slider.press("ArrowRight");
  await expect(model.getByText(/^scores/)).toHaveText(says(1.05));
  await slider.fill("2");
  await expect(model.getByText(/^scores/)).toHaveText(says(2));
  await expect(slider).toHaveAttribute("aria-valuetext", "2× your minimum. Flip score 74, Rental score 99");
  await expect(model.getByRole("row", { name: /^Your minimum/ }).getByRole("cell")).toHaveText(["50", "50"]);
  await expect(model.getByRole("row", { name: /^3\.5× your minimum/ }).getByRole("cell").first()).toHaveText("90");
  await expect(model.getByRole("row", { name: /^1\.5× your minimum/ }).getByRole("cell").last()).toHaveText("90");
  if (!isMobile) {
    await model.getByRole("img", { name: /^Line chart/ }).hover();
    await expect(slider).not.toHaveValue("2");
  }
  // The returns follow her own minimums.
  await box(page, FLIP).fill("20");
  await slider.fill("1.5");
  await expect(model).toContainText("Flip, 30.0% return");
});

test("a link to a row opens it", async ({ page }) => {
  await open(page, "/settings#scoring");
  await expect(disclosure(page, "Scoring model")).toHaveAttribute("open");
  await expect(disclosure(page, "Scoring model").locator("summary").first()).toBeInViewport();
  await openAnalysis(page, "P021");
  await page.getByRole("link", { name: "See the score curves in Settings" }).click();
  await expect(disclosure(page, "Scoring model")).toHaveAttribute("open");
});
