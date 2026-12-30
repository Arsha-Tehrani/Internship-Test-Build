import { expect } from "@playwright/test";
import {
  answer, answerKey, box, card, cardScore, disclosure, expectIds, expectSaved, field, idsIn, isPending, measure, open, openUnfolded, overview, pinned,
  refresh, score, scoreFor, test, unfold,
} from "./helpers";

const FLIP = "Minimum flip ROI";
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

test("the closed page is about one phone screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await open(page, "/settings");
  const height = await page.locator("main").evaluate((main) => main.firstElementChild!.getBoundingClientRect().height);
  // 844px of a common phone, with a little scrolling allowed.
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
  await expect(overview(page)).toContainText(`${qualify} qualify`);
  for (const id of ["P021", "P004", "P026"]) {
    const { flipReturn, rentalScore } = answer(id);
    const flip = scoreFor(flipReturn, 0.2, 0.77);
    const [high, low] = [Math.max(flip, rentalScore), Math.min(flip, rentalScore)];
    await openUnfolded(page, `/house/${id}`);
    await expect(page.getByTestId("house-score")).toHaveText(score(high + (0.3 * (100 - high) * low) / 100));
    await expect(measure(disclosure(page, "How the score works"), "Flip score")).toHaveText(score(flip));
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
  await openUnfolded(page, "/house/P004");
  await expect(measure(disclosure(page, "Compared with the market"), "Flip market score")).toHaveText(score(scoreFor(answer("P004").flipReturn, 0.2, 0.77)));
  await expect(measure(disclosure(page, "How the score works"), "Flip score")).toHaveText(score(answer("P004").flipScore));
  await open(page, "/");
  await expectIds(pinned(page), ["P021", "P023", "P004"]);
});

test("a warning level changes the flags and nothing else", async ({ page }) => {
  await open(page, "/");
  const before = await idsIn(page);
  await expect(card(page, "P004")).not.toContainText("to verify");
  await openUnfolded(page, "/settings");
  await box(page, "Flip warning level").fill("30");
  await expectSaved(page);
  await refresh(page);
  await unfold(page);
  await expect(box(page, "Flip warning level")).toHaveValue("30%");
  await open(page, "/");
  await expect(card(page, "P004")).toContainText("1 to verify");
  expect(await idsIn(page)).toEqual(before);
  await expect(overview(page)).toContainText("12 qualify");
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
  await box(page, "Repairs").fill("50000");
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
    FLIP, RENTAL, "How much a backup plan matters", "Buying costs", "Selling costs", "Holding time", "Utilities while holding", "Vacancy", "Management",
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

test("the two curve values are shown and explained but locked", async ({ page }) => {
  await openUnfolded(page, "/settings");
  const model = disclosure(page, "Scoring model");
  await expect(measure(model, "Flip sensitivity")).toHaveText("Locked at 0.77");
  await expect(measure(model, "Rental sensitivity")).toHaveText("Locked at 3.7");
  // Only the backup plan can be typed in, and only the chart has a slider.
  await expect(model.getByRole("textbox")).toHaveCount(1);
  await expect(model.getByRole("slider")).toHaveCount(1);
  await expect(model.getByRole("button", { name: /unlock/i })).toHaveCount(0);
});

test("the score chart reads out real scores, by keyboard, pointer and table", async ({ page, isMobile }) => {
  await openUnfolded(page, "/settings");
  const model = disclosure(page, "Scoring model");
  const slider = model.getByRole("slider");
  const says = (ratio: number) => [`scores ${score(scoreFor(ratio, 1, 0.77))}`, `scores ${score(scoreFor(ratio, 1, 3.7))}`];
  await slider.fill("1");
  await expect(model.getByText(/^scores/)).toHaveText(["scores 50", "scores 50"]);
  await slider.press("ArrowRight");
  await expect(model.getByText(/^scores/)).toHaveText(says(1.05));
  await slider.fill("2");
  await expect(model.getByText(/^scores/)).toHaveText(says(2));
  await expect(slider).toHaveAttribute("aria-valuetext", "2× your minimum. Flip score 69, Rental score 99");
  await expect(model.getByRole("row", { name: /^Your minimum/ }).getByRole("cell")).toHaveText(["50", "50"]);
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
  await openUnfolded(page, "/house/P021");
  await page.getByRole("link", { name: "See the score curves in Settings" }).click();
  await expect(disclosure(page, "Scoring model")).toHaveAttribute("open");
});
