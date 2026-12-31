import { expect, type Page } from "@playwright/test";
import {
  answer, box, card, disclosure, expectSaved, field, open, openUnfolded, pinned, preview, property, saveStatus, saveToShortlist, showFilters, slider,
  idsIn, score, test, unfold,
} from "./helpers";
import { HOUSE_FIELDS } from "../src/lib/deal/defaults";
import { rememberVisitor } from "./support/neon-visitors";

/**
 * Mistakes that a person, a review or a screenshot found after every test had passed.
 * Each test here failed when its fix was taken out. docs/BUILD_NOTES.md has the story.
 */

const repairs = HOUSE_FIELDS.repairs.label;
const apply = (page: Page) => page.getByRole("button", { name: "Apply changes" }).click();

async function edit(page: Page) {
  await open(page, "/house/P021");
  await page.getByRole("tab", { name: "Assumptions" }).click();
  await unfold(page);
}

const compareBox = (page: Page, id: string) => page.getByRole("checkbox", { name: `Compare ${property(id).address}` });

test("the phone navigation stays at the bottom of the screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "On a wide screen the navigation is in the header.");
  await open(page, "/");
  const nav = page.getByRole("navigation", { name: "Main" });
  const screen = page.viewportSize()?.height ?? 0;
  for (const distance of [0, 1500]) {
    await page.evaluate((y) => window.scrollTo(0, y), distance);
    await expect.poll(async () => {
      const place = await nav.boundingBox();
      return Math.round((place?.y ?? 0) + (place?.height ?? 0));
    }).toBe(screen);
  }
});

test("the first top pick fits on a phone's first screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Phones only.");
  await open(page, "/");
  const first = await pinned(page).getByRole("article").first().boundingBox();
  const nav = await page.getByRole("navigation", { name: "Main" }).boundingBox();
  expect((first?.y ?? 0) + (first?.height ?? 0)).toBeLessThanOrEqual(nav?.y ?? 0);
});

test("every page has its own title, with the app's name", async ({ page }) => {
  const titles = {
    "/": "Deals", "/settings": "Settings", "/shortlist": "Shortlist", "/compare": "Compare", "/house/P021": property("P021").address,
    "/house/P010": property("P010").address, "/house/NOPE": "House not found",
  };
  for (const [path, title] of Object.entries(titles)) {
    await open(page, path);
    await expect(page).toHaveTitle(`${title} | Deal Ranker`);
  }
});

test("a loss is worded the same on the card, the house page and in Compare", async ({ page }) => {
  // "Loss of" is for screen readers. "−$7,361 loss" would say it twice.
  const loss = /Loss of −\$[\d,]+/;
  const twice = /−\$[\d,.K]+(\/yr)? loss/i;
  expect(answer("P010").flipProfit).toBeLessThan(0);
  await openUnfolded(page, "/?strategy=flip");
  await expect(card(page, "P010")).toContainText(loss);
  await expect(card(page, "P010")).not.toContainText(twice);
  await open(page, "/?preview=P010");
  await expect(preview(page)).toContainText(loss);
  await expect(preview(page)).not.toContainText(twice);
  await openUnfolded(page, "/house/P010");
  await expect(page.locator("main")).toContainText(loss);
  await expect(page.locator("main")).not.toContainText(twice);
  await open(page, "/compare?houses=P010,P021");
  await page.getByRole("radio", { name: "Flip" }).click();
  await expect(page.getByRole("row", { name: /^Est. profit/ })).toContainText(loss);
  await expect(page.locator("main")).not.toContainText(twice);
});

test("the houses picked to compare are still picked after opening one and coming back", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023", "P004", "P029"]);
  await open(page, "/shortlist");
  await compareBox(page, "P021").click();
  await compareBox(page, "P029").click();
  const compare = page.getByRole("link", { name: "Compare 3 houses" });
  const picked = page.getByRole("columnheader");
  await compare.click();
  await expect(picked).toHaveText([/Ash Dr/, /Walnut Dr/, /Birch Ave/]);
  await picked.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/house\//);
  await page.goBack();
  await expect(picked).toHaveText([/Ash Dr/, /Walnut Dr/, /Birch Ave/]);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Shortlist" }).click();
  await expect(compareBox(page, "P021")).not.toBeChecked();
  await expect(compareBox(page, "P029")).toBeChecked();
});

test("a 4th Compare box says why it is blocked, but isn't marked as disabled", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023", "P004", "P029"]);
  await open(page, "/shortlist");
  await expect(compareBox(page, "P029")).toBeEnabled();
  await expect(compareBox(page, "P029")).toHaveAccessibleDescription(/compare 3 at a time/);
});

test("the same below-minimum result appears on Shortlist and Overview", async ({ page }) => {
  await saveToShortlist(page, ["P026"]);
  await open(page, "/shortlist");
  await expect(page.getByRole("listitem").filter({ hasText: property("P026").address })).toContainText("Below minimum");
  await openUnfolded(page, "/house/P026");
  await expect(page.getByTestId("house-score")).toHaveText(score(answer("P026").houseScore));
  await expect(page.locator("main")).toContainText("Below minimum");
});

test("no matches only mentions price when a price filter is on", async ({ page }) => {
  await open(page, "/?city=Memphis%2C+TN&beds=5");
  await expect(page.getByRole("heading", { name: "No houses match your filters" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("wider price range");
  await showFilters(page);
  await page.getByLabel("Highest price", { exact: true }).selectOption("100000");
  await expect(page.locator("main")).toContainText("Try a wider price range");
});

test("holding time says it is in months", async ({ page }) => {
  for (const path of ["/house/P021", "/settings"]) {
    await openUnfolded(page, path);
    if (path.startsWith("/house")) {
      await page.getByRole("tab", { name: "Assumptions" }).click();
      await unfold(page);
    }
    await expect(field(page, "Holding time").getByText("months", { exact: true })).toBeVisible();
  }
});

test("Settings doesn't claim every value was looked up", async ({ page }) => {
  await openUnfolded(page, "/settings");
  const sources = disclosure(page, "Data sources and methods");
  await expect(sources).toContainText('We label modeling choices without a published source as "Our assumption".');
  await expect(sources.getByRole("term").filter({ hasText: "Utilities while holding" }).locator("..")).toContainText("Our assumption");
});

test("a reset with nothing to reset looks and acts disabled", async ({ page }) => {
  await openUnfolded(page, "/settings");
  const reset = page.getByRole("button", { name: "Restore all defaults" });
  const opacity = () => reset.evaluate((button) => Number(getComputedStyle(button).opacity));
  await expect.poll(opacity).toBeLessThan(0.7);
  await reset.click({ force: true });
  await expect(page.getByText("Nothing changed yet.")).toBeVisible();
  await box(page, "Minimum flip ROI").fill("12");
  await expect.poll(opacity).toBe(1);
});

test.describe("keyboard focus isn't lost when the pressed button disappears", () => {
  const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).press("Enter");

  test("Reset, on one value", async ({ page }) => {
    await edit(page);
    await box(page, repairs).fill("50000");
    await press(page, `Reset ${repairs}`);
    await expect(slider(page, repairs)).toBeFocused();
  });

  test("Reset, on one setting", async ({ page }) => {
    await open(page, "/settings");
    await box(page, "Minimum flip ROI").fill("12");
    await press(page, "Reset Minimum flip ROI");
    await expect(box(page, "Minimum flip ROI")).toBeFocused();
  });

  test("Reset property", async ({ page }) => {
    await edit(page);
    await box(page, repairs).fill("50000");
    await press(page, "Reset property");
    await expect(box(page, repairs)).toHaveValue("$27,000");
    await expect(page.getByRole("tab", { name: "Assumptions" })).toHaveAttribute("aria-selected", "true");
  });

  test("Couldn't save, retry", async ({ page }) => {
    await edit(page);
    await page.route("**/api/**", (route) => route.abort());
    await box(page, repairs).fill("60000");
    await apply(page);
    await expect(page.getByRole("button", { name: "Couldn't save, retry" })).toBeVisible();
    await page.unroute("**/api/**");
    await press(page, "Couldn't save, retry");
    await expectSaved(page);
    await expect(saveStatus(page)).toBeFocused();
  });

  test("Clear filters", async ({ page }) => {
    await open(page, "/?beds=4");
    await press(page, "Clear filters");
    await expect(page.locator("#main")).toBeFocused();
  });

  test("Remove, on the Shortlist", async ({ page }) => {
    await saveToShortlist(page, ["P021", "P023"]);
    await open(page, "/shortlist");
    await press(page, `Remove ${property("P021").address}`);
    await expect(page.getByRole("heading", { name: "1 saved house" })).toBeFocused();
  });

  test("Undo, on Settings", async ({ page }) => {
    await openUnfolded(page, "/settings");
    await box(page, "Minimum flip ROI").fill("12");
    await press(page, "Restore all defaults");
    await press(page, "Undo");
    await expect(page.getByRole("button", { name: "Restore all defaults" })).toBeFocused();
  });
});

test("each value's name is level with its text box", async ({ page }) => {
  await edit(page);
  const gaps = await page.getByRole("textbox").evaluateAll((boxes) =>
    (boxes as HTMLInputElement[]).map((input) => ({
      name: input.labels?.[0]?.textContent,
      gap: Math.abs((input.labels?.[0]?.getBoundingClientRect().top ?? -99) - input.getBoundingClientRect().top),
    })));
  expect(gaps.length).toBeGreaterThan(10);
  expect(gaps.filter(({ gap }) => gap > 1)).toEqual([]);
});

test("an edit shows up in another open tab without a refresh", async ({ page, context }) => {
  const other = await context.newPage();
  await edit(page);
  await openUnfolded(other, "/");
  const position = async () => (await idsIn(other)).indexOf("P021");
  const original = await position();
  expect(original).toBeGreaterThanOrEqual(0);
  await box(page, repairs).fill("150000");
  await expect(card(other, "P021")).not.toContainText("Adjusted");
  await apply(page);
  await expect.poll(position).toBeGreaterThan(original);
  await expect(card(other, "P021")).toContainText("Adjusted");
});

test("a change that failed to save is sent on the next visit", async ({ page, browser }) => {
  await edit(page);
  await page.route("**/api/**", (route) => route.abort());
  await box(page, repairs).fill("50000");
  await apply(page);
  await expect(page.getByRole("button", { name: "Couldn't save, retry" })).toBeVisible();
  await page.goto("about:blank");
  await page.unroute("**/api/**");
  await open(page, "/");
  await expectSaved(page);

  // The same visitor with an empty browser can only get it from the server.
  const context = await browser.newContext({ storageState: { cookies: await page.context().cookies(), origins: [] } });
  const elsewhere = await context.newPage();
  await edit(elsewhere);
  await expect(box(elsewhere, repairs)).toHaveValue("$50,000");
  await rememberVisitor(context);
  await context.close();
});
