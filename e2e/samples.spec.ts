import { expect } from "@playwright/test";
import { samples } from "../data/samples/load";
import { box, expectSaved, idsIn, open, pinned, refresh, score, showFilters, test } from "./helpers";
import { SAMPLES_PORT } from "./support/ports";

/** The real pages with every invented house in data/samples/ loaded at once. */
test.use({ baseURL: `http://localhost:${SAMPLES_PORT}` });

const houses = samples.flatMap((sample) => sample.houses);
const answers = samples.flatMap((sample) => sample.listings);
const scored = answers.filter((a) => a.houseScore !== null).sort((a, b) => (b.houseScore ?? 0) - (a.houseScore ?? 0) || a.id.localeCompare(b.id));

test("every house shows the right score and rank", async ({ page }) => {
  await open(page, "/");
  const shown = await page.getByRole("article").evaluateAll((cards) =>
    cards.map((card) => ({
      id: card.querySelector("a")?.getAttribute("href")?.split("/").pop() ?? "",
      rank: card.querySelector("p")?.textContent,
      score: card.querySelector("[data-testid=house-score]")?.textContent,
    })));
  const expected = [
    ...scored.map((a, i) => ({ id: a.id, rank: `Rank ${i + 1}`, score: score(a.houseScore ?? 0) })),
    ...answers.filter((a) => a.houseScore === null).map((a) => ({ id: a.id, rank: "Not ranked", score: "Needs data" })),
  ];
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  expect(shown.sort(byId)).toEqual(expected.sort(byId));
});

test("the best three for sale are on top, then the rest in order with unscored houses last", async ({ page }) => {
  await open(page, "/");
  const pending = new Set(houses.filter((house) => house.status === "Pending").map((house) => house.id));
  const top = scored.filter((a) => !pending.has(a.id)).slice(0, 3);
  expect(await idsIn(pinned(page))).toEqual(top.map((a) => a.id));
  const rest = scored.filter((a) => !top.includes(a));
  const order = [...top, ...rest.filter((a) => a.meetsATarget), ...rest.filter((a) => !a.meetsATarget)].map((a) => a.id);
  const all = await idsIn(page);
  expect(all.slice(0, order.length)).toEqual(order);
  expect(all).toHaveLength(answers.length);
});

test("filters, a changed target and a refresh work with this many houses", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Flip target").fill("20");
  await expectSaved(page);
  await open(page, "/");
  await showFilters(page);
  await page.getByLabel("City", { exact: true }).selectOption("Atlanta, GA");
  const inAtlanta = houses.filter((house) => house.city === "Atlanta").map((house) => house.id).sort();
  await expect(page.getByText(`Showing ${inAtlanta.length} of ${houses.length} houses`)).toBeVisible();
  await refresh(page);
  await expect(page.getByText(`Showing ${inAtlanta.length} of ${houses.length} houses`)).toBeVisible();
  expect((await idsIn(page)).sort()).toEqual(inAtlanta);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
