import { expect, type Locator, type Page } from "@playwright/test";
import answers from "../data/expected-results.json";
import properties from "../data/properties.json";

/** Expected values come from the answer key and the raw listings, never from the app's own code. */
export const answerKey = answers.listings;
export const answer = (id: string) => found(answerKey.find((a) => a.id === id));
export const property = (id: string) => found(properties.find((p) => p.id === id));
export const allHouses = properties;

function found<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("No such house in the data");
  return value;
}

/** Every house, best first. The rank number is the position in this list, starting at 1. */
export const rankedIds = [...answerKey].sort((a, b) => b.houseScore - a.houseScore).map((a) => a.id);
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
 * Waits until React has taken over every control, so a test's first edit counts.
 * Scripts arrive after the page is already visible. The saving tests cover typing before that.
 */
async function ready(page: Page) {
  await page.waitForFunction(() => {
    type Fiber = { return: Fiber | null; stateNode: { current: Fiber } };
    const controls = [...document.querySelectorAll("main h1, main input, main select, main button")];
    return document.querySelector("main h1") !== null && controls.every((el) => {
      const key = Object.keys(el).find((name) => name.startsWith("__reactFiber"));
      let fiber = key ? (el as unknown as Record<string, Fiber>)[key] : null;
      while (fiber?.return) fiber = fiber.return;
      return fiber !== null && fiber.stateNode.current === fiber;
    });
  });
}

export async function open(page: Page, path: string) {
  const response = await page.goto(path);
  await ready(page);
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
export const cardScore = (page: Page, id: string) => card(page, id).getByTestId("house-score");
export const shortlistButton = (page: Page, id: string) =>
  page.getByRole("button", { name: `Shortlist ${property(id).address}`, exact: true });

/** The pinned houses at the top of Deals. */
export const pinned = (page: Page) => page.getByRole("region", { name: /^(Look at|The best)/ });
export const aboveLine = (page: Page) => page.getByRole("region", { name: "Meets at least one of your targets" });
export const belowLine = (page: Page) => page.getByRole("region", { name: /^Below the line/ });

/** House ids in the order they appear. */
export const idsIn = (area: Page | Locator) =>
  area.getByRole("article").getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")?.split("/").pop() ?? ""));
export const expectIds = (area: Page | Locator, ids: string[]) => expect.poll(() => idsIn(area)).toEqual(ids);

/** On a phone the filters are behind a button. */
export async function showFilters(page: Page) {
  const toggle = page.getByRole("button", { name: /^Filters/ });
  if ((await toggle.isVisible()) && (await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
}

export const summary = (page: Page) => page.getByRole("region", { name: "Results at a glance" });

/** The open tab. The one just left stays in the page for a moment, marked inert. */
export const panel = (page: Page) => page.locator("[role=tabpanel]:not([inert])");

/** The value next to a name on a house page, such as "Market score". */
export const measure = (page: Page, name: string) =>
  panel(page).getByRole("term").filter({ hasText: new RegExp(`^${name}$`) }).locator("..").getByRole("definition");
export const row = (page: Page, name: string | RegExp) => panel(page).getByRole("row", { name });

export async function saveToShortlist(page: Page, ids: string[]) {
  await open(page, "/");
  for (const id of ids) {
    await shortlistButton(page, id).click();
    await expect(shortlistButton(page, id)).toHaveAttribute("aria-pressed", "true");
  }
  await expectSaved(page);
}
