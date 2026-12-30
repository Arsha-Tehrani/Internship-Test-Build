import { expect } from "@playwright/test";
import {
  answer, answerKey, box, card, cardScore, expectIds, expectSaved, field, idsIn, measure, open, pinned, refresh, score, scoreFor, slider, test,
} from "./helpers";

test("changing a target changes the scores and survives a refresh", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Flip target").fill("20");
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, "Flip target")).toHaveValue("20%");
  await open(page, "/");
  for (const id of ["P021", "P004", "P026"]) {
    const { flipReturn, rentalScore } = answer(id);
    const flip = scoreFor(flipReturn, 0.2, 0.77);
    const [high, low] = [Math.max(flip, rentalScore), Math.min(flip, rentalScore)];
    await expect(cardScore(page, id)).toHaveText(score(high + (0.3 * (100 - high) * low) / 100));
    await expect(card(page, id).getByRole("img", { name: new RegExp(`^Flip score: ${score(flip)} `) })).toBeVisible();
  }
});

test("with the backup plan at 0 the house score is the better score", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "How much a backup plan matters").fill("0");
  await expectSaved(page);
  await open(page, "/");
  for (const a of answerKey.slice(0, 8)) await expect(cardScore(page, a.id)).toHaveText(score(Math.max(a.flipScore, a.rentalScore)));
});

test("when no house meets a target it says so above the top 3", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Flip target").fill("100");
  await box(page, "Rental target").fill("50");
  await expectSaved(page);
  await open(page, "/");
  const message = page.getByText("No available house meets your targets right now.");
  await expect(message).toBeVisible();
  const [above, below] = [await message.boundingBox(), await pinned(page).boundingBox()];
  expect(above?.y).toBeLessThan(below?.y ?? 0);
  const top = await idsIn(pinned(page));
  expect(top).toHaveLength(3);
  for (const id of top) expect(answer(id).status).not.toBe("Pending");
});

test("a state's tax only changes houses in that state", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Property tax, Texas").fill("5");
  await expectSaved(page);
  await open(page, "/");
  await expect(cardScore(page, "P021")).not.toHaveText(score(answer("P021").houseScore));
  await expect(cardScore(page, "P023")).toHaveText(score(answer("P023").houseScore));
});

test("national typicals change the market score and never the ranking", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Typical flip return").fill("20");
  await expectSaved(page);
  await open(page, "/house/P004");
  await expect(measure(page, "Market score").first()).toHaveText(score(scoreFor(answer("P004").flipReturn, 0.2, 0.77)));
  await expect(measure(page, "Flip score").first()).toHaveText(score(answer("P004").flipScore));
  await open(page, "/");
  await expectIds(pinned(page), ["P021", "P023", "P004"]);
});

test("one setting can be reset, and it stays reset", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Flip target").fill("15");
  await box(page, "Vacancy").fill("9");
  await expect(field(page, "Flip target")).toContainText("Adjusted");
  await expect(field(page, "Flip target")).toContainText("Default: 10%");
  await field(page, "Flip target").getByRole("button", { name: "Reset Flip target" }).click();
  await expect(box(page, "Flip target")).toHaveValue("10%");
  await expect(field(page, "Flip target")).not.toContainText("Adjusted");
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, "Flip target")).toHaveValue("10%");
  await expect(box(page, "Vacancy")).toHaveValue("9%");
});

test("reset everything on this page works, stays, and leaves house changes alone", async ({ page }) => {
  await open(page, "/house/P021");
  await box(page, "Repairs").fill("50000");
  await expectSaved(page);
  await open(page, "/settings");
  const reset = page.getByRole("button", { name: "Reset everything on this page" });
  await expect(reset).toBeDisabled();
  await box(page, "Rental target").fill("6");
  await box(page, "Insurance, Texas").fill("9000");
  await expect(page.getByText("2 changed")).toBeVisible();
  await reset.click();
  await expect(box(page, "Rental target")).toHaveValue("8%");
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, "Rental target")).toHaveValue("8%");
  await expect(box(page, "Insurance, Texas")).toHaveValue("$4,582");
  await open(page, "/house/P021");
  await expect(box(page, "Repairs")).toHaveValue("$50,000");
});

test("undo brings the settings back after a full reset", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Rental target").fill("6");
  await page.getByRole("button", { name: "Reset everything on this page" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box(page, "Rental target")).toHaveValue("6%");
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, "Rental target")).toHaveValue("6%");
});

test("every setting has a slider that moves its box, and a source or 'Our assumption'", async ({ page }) => {
  await open(page, "/settings");
  const names = [
    "Flip target", "Rental target", "How much a backup plan matters", "Buying costs", "Selling costs", "Holding time",
    "Utilities while holding", "Vacancy", "Management", "Maintenance", "Property tax, Texas", "Insurance, Texas",
    "Typical flip return", "Typical rental return",
  ];
  for (const name of names) {
    const before = await box(page, name).inputValue();
    await expect(field(page, name).getByRole("link").or(field(page, name).getByText("Our assumption")).first()).toBeVisible();
    await slider(page, name).press("ArrowRight");
    await expect(box(page, name)).not.toHaveValue(before);
    expect(await slider(page, name).getAttribute("aria-valuetext")).toContain(await box(page, name).inputValue());
  }
  await expect(page.getByText("14 changed")).toBeVisible();
});

test("each state has its own tax and insurance", async ({ page }) => {
  await open(page, "/settings");
  const states = { Texas: ["1.4%", "$4,582"], Georgia: ["0.79%", "$2,301"], Tennessee: ["0.49%", "$3,198"], Indiana: ["0.76%", "$2,869"], Missouri: ["0.89%", "$3,783"] };
  for (const [state, [tax, insurance]] of Object.entries(states)) {
    await page.getByRole("tab", { name: state }).click();
    await expect(box(page, `Property tax, ${state}`)).toHaveValue(tax);
    await expect(box(page, `Insurance, ${state}`)).toHaveValue(insurance);
  }
});

test("the fixed values are shown and explained but can't be changed", async ({ page }) => {
  await open(page, "/settings");
  const fixed = page.getByRole("region", { name: "Fixed values" });
  await expect(fixed).toContainText("0.77");
  await expect(fixed).toContainText("3.7");
  await expect(fixed.locator("input, select, button")).toHaveCount(0);
});
