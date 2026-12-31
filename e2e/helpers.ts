import { expect, test as base, type Locator, type Page } from "@playwright/test";
import answers from "../data/expected-results.json";
import properties from "../data/properties.json";
import { rememberVisitor } from "./support/neon-visitors";

/** Playwright's test. In a run against Neon it also notes who the visitor was, for the cleanup. */
export const test = base.extend({
  context: async ({ context }, provide) => {
    await provide(context);
    await rememberVisitor(context);
  },
});

/** Expected values come from the answer key and the raw listings, never from the app's own code. */
export const answerKey = answers.listings;
export const answer = (id: string) => found(answerKey.find((a) => a.id === id));
export const property = (id: string) => found(properties.find((p) => p.id === id));
export const allHouses = properties;

function found<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("No such house in the data");
  return value;
}

type Answer = (typeof answerKey)[number];
/** Houses that qualify first, then the best score. The rank number is the position in the list, starting at 1. */
export const rankBy = (qualifies: (a: Answer) => boolean, scoreOf: (a: Answer) => number, from: Answer[] = answerKey) =>
  [...from].sort((a, b) => Number(qualifies(b)) - Number(qualifies(a)) || scoreOf(b) - scoreOf(a) || a.id.localeCompare(b.id)).map((a) => a.id);
export const rankedIds = rankBy((a) => a.meetsATarget, (a) => a.houseScore);
export const isPending = (id: string) => answer(id).status === "Pending";
export const rankOf = (id: string) => rankedIds.indexOf(id) + 1;

export const money = (value: number) => {
  // Half a dollar rounds away from zero, for a loss too.
  const size = Math.round(Math.abs(value));
  const text = `$${size.toLocaleString("en-US")}`;
  return value < 0 && size > 0 ? `−${text}` : text;
};
export const percent = (value: number) => `${(value * 100).toFixed(1)}%`.replace("-", "−");
export const score = (value: number) => String(Math.min(99, Math.round(value)));
/** SCORING.md, step 2. */
export const scoreFor = (rate: number, target: number, p: number) => (rate <= 0 ? 0 : 100 * (1 - 0.5 ** ((rate / target) ** p)));

/**
 * Waits until the page reacts to input, so a test's first edit counts.
 * Scripts arrive after the page is already visible. The saving tests cover typing before that.
 */
async function ready(page: Page) {
  await page.waitForFunction(() => performance.getEntriesByName("app-ready").length > 0 && document.querySelector("main h1") !== null);
}

export async function open(page: Page, path: string) {
  const response = await page.goto(path);
  await ready(page);
  return response;
}

/** Opens the closed rows on a page, such as "Costs we assumed". All of them when no title is given. */
export async function unfold(page: Page, ...titles: string[]) {
  await page.locator("main details").evaluateAll((rows, titles) => {
    for (const row of rows as HTMLDetailsElement[]) {
      if (titles.length === 0 || titles.includes(row.querySelector("summary h3")?.textContent ?? "")) row.open = true;
    }
  }, titles);
  // They slide open. Until that ends, part of the content isn't there yet to be read or clicked.
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
    .map((animation) => animation.finished.catch(() => null))).then(() => undefined));
}

/** Settings and the house page keep most values in closed rows. */
export async function openUnfolded(page: Page, path: string) {
  const response = await open(page, path);
  await unfold(page);
  return response;
}

export async function refresh(page: Page) {
  await page.reload();
  await ready(page);
}

export const saveStatus = (page: Page) => page.getByRole("status").filter({ hasText: /^\s*(Saving|Saved|Couldn.t save, retry)\s*$/ });
export const expectSaved = (page: Page) => expect(saveStatus(page)).toHaveText("Saved");

export const box = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
export const slider = (page: Page, name: string) => page.getByRole("slider", { name: `${name} slider`, exact: true });
/** The slider, text box, reset and source of one value. */
export const field = (page: Page, name: string) => page.getByRole("group", { name, exact: true });

/** Types like a person: replaces what is there, one key at a time. */
export async function typeInto(input: Locator, text: string) {
  await input.click();
  await input.selectText();
  await input.pressSequentially(text);
}

export const card = (page: Page, id: string) =>
  page.getByRole("article").filter({ has: page.getByRole("link", { name: property(id).address, exact: true }) });
export const cardScore = (page: Page, id: string) => card(page, id).getByTestId("score");
export const shortlistButton = (page: Page, id: string) =>
  page.getByRole("button", { name: `Shortlist ${property(id).address}`, exact: true });

/** The featured houses that qualify, and the ones shown instead when too few do. */
export const pinned = (page: Page) => page.getByRole("region", { name: /^Top qualifying/ });
export const closest = (page: Page) => page.getByRole("region", { name: /^(Closest to qualifying|No available house qualifies)/ });
export const aboveLine = (page: Page) => page.getByRole("region", { name: /^More qualifying/ });
export const belowLine = (page: Page) => page.locator("details").filter({ has: page.locator("#below") });
export const strategy = (page: Page, name: "Both" | "Flip" | "Rental") => page.getByRole("radiogroup", { name: "Strategy" }).getByRole("radio", { name });
export const overview = (page: Page) => page.getByTestId("overview");

/** The quick look that opens over the list. */
export const preview = (page: Page) => page.getByRole("dialog");
export const openPreview = (page: Page, id: string) => card(page, id).getByRole("link").click();

/** House ids in the order they appear. */
export const idsIn = (area: Page | Locator) =>
  area.getByRole("article").getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")?.split("?")[0].split("/").pop() ?? ""));
export const expectIds = (area: Page | Locator, ids: string[]) => expect.poll(() => idsIn(area)).toEqual(ids);

/** On a phone the filters are behind a button. */
export async function showFilters(page: Page) {
  const toggle = page.getByRole("button", { name: /^Filters/ });
  if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
}

export const summary = (page: Page) => page.getByRole("region", { name: "Results at a glance" });

/** One of the rows that open on a page, by its title. */
export const disclosure = (page: Page, title: string) =>
  page.locator("main details").filter({ has: page.getByRole("heading", { level: 3, name: title, exact: true, includeHidden: true }) });
/** The value next to a name, such as "House score". */
export const measure = (area: Locator, name: string) =>
  area.getByRole("term").filter({ hasText: new RegExp(`^${name}$`) }).locator("..").getByRole("definition").first();

export async function saveToShortlist(page: Page, ids: string[]) {
  await openUnfolded(page, "/");
  for (const id of ids) {
    await shortlistButton(page, id).click();
    await expect(shortlistButton(page, id)).toHaveAttribute("aria-pressed", "true");
  }
  await expectSaved(page);
}
