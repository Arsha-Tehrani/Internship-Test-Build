import { expect, type Page } from "@playwright/test";
import {
  answer, box, card, cardScore, expectSaved, field, open, pinned, property, saveStatus, saveToShortlist, showFilters, slider,
  summary, test,
} from "./helpers";
import { rememberVisitor } from "./support/neon-visitors";

/**
 * Mistakes that a person, a review or a screenshot found after every test had passed.
 * Each test here failed when its fix was taken out. docs/BUILD_NOTES.md has the story.
 */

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
    "/": "Deals", "/settings": "Settings", "/shortlist": "Shortlist", "/house/P021": property("P021").address,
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
  await saveToShortlist(page, ["P010", "P021"]);
  await expect(card(page, "P010")).toContainText(loss);
  await expect(card(page, "P010")).not.toContainText(twice);
  await open(page, "/house/P010");
  await expect(summary(page)).toContainText(loss);
  await expect(page.locator("main")).not.toContainText(twice);
  await open(page, "/shortlist");
  await expect(page.getByRole("row", { name: /^Flip: Profit/ })).toContainText(loss);
  await expect(page.locator("main")).not.toContainText(twice);
});

test("the houses picked to compare are still picked after opening one and coming back", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023", "P004", "P029"]);
  await open(page, "/shortlist");
  await compareBox(page, "P021").click();
  await compareBox(page, "P029").click();
  const picked = page.getByRole("columnheader");
  await expect(picked).toHaveText([/Ash Dr/, /Walnut Dr/, /Birch Ave/]);
  await picked.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/house\//);
  await page.getByRole("link", { name: "Shortlist", exact: true }).click();
  await expect(picked).toHaveText([/Ash Dr/, /Walnut Dr/, /Birch Ave/]);
  await expect(compareBox(page, "P021")).not.toBeChecked();
});

test("a 4th Compare box says why it is blocked, but isn't marked as disabled", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023", "P004", "P029"]);
  await open(page, "/shortlist");
  await expect(compareBox(page, "P029")).toBeEnabled();
  await expect(compareBox(page, "P029")).toHaveAccessibleDescription(/compare 3 at a time/);
});

test("the Shortlist doesn't say a house score of 50 meets the target", async ({ page }) => {
  // P026 scores just over 50 and misses both targets.
  await saveToShortlist(page, ["P026"]);
  await open(page, "/shortlist");
  const house = page.getByRole("listitem").filter({ hasText: property("P026").address });
  await expect(house.getByTestId("house-score")).toHaveText("51");
  await expect(house).toContainText("Misses both targets");
  await expect(page.getByText("A flip or rental score of 50 meets your target. The house score combines the two.")).toBeVisible();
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
    await open(page, path);
    await expect(field(page, "Holding time").getByText("months", { exact: true })).toBeVisible();
  }
});

test("Costs doesn't claim every value was looked up", async ({ page }) => {
  await open(page, "/settings");
  const costs = page.getByRole("region", { name: "Costs", exact: true });
  await expect(field(page, "Utilities while holding")).toContainText("Our assumption");
  await expect(costs).toContainText("Mostly averages we looked up.");
});

test("a reset with nothing to reset looks and acts disabled", async ({ page }) => {
  await open(page, "/settings");
  const reset = page.getByRole("button", { name: "Reset everything on this page" });
  const opacity = () => reset.evaluate((button) => Number(getComputedStyle(button).opacity));
  await expect.poll(opacity).toBeLessThan(0.7);
  await reset.click({ force: true });
  await expect(page.getByText("Nothing changed yet.")).toBeVisible();
  await box(page, "Flip target").fill("12");
  await expect.poll(opacity).toBe(1);
});

test.describe("keyboard focus isn't lost when the pressed button disappears", () => {
  const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).press("Enter");

  test("Reset, on one value", async ({ page }) => {
    await open(page, "/house/P021");
    await box(page, "Repairs").fill("50000");
    await press(page, "Reset Repairs");
    await expect(slider(page, "Repairs")).toBeFocused();
  });

  test("Reset this house", async ({ page }) => {
    await open(page, "/house/P021");
    await box(page, "Repairs").fill("50000");
    await press(page, "Reset this house");
    await expect(page.getByRole("heading", { name: "Your estimates" })).toBeFocused();
  });

  test("Couldn't save, retry", async ({ page }) => {
    await open(page, "/house/P021");
    await page.route("**/api/**", (route) => route.abort());
    await box(page, "Repairs").fill("60000");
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
    await open(page, "/settings");
    await box(page, "Flip target").fill("12");
    await press(page, "Reset everything on this page");
    await press(page, "Undo");
    await expect(page.getByRole("button", { name: "Reset everything on this page" })).toBeFocused();
  });
});

test("each value's name is level with its text box", async ({ page }) => {
  for (const path of ["/house/P021", "/settings"]) {
    await open(page, path);
    const gaps = await page.getByRole("textbox").evaluateAll((boxes) =>
      (boxes as HTMLInputElement[]).map((input) => ({
        name: input.labels?.[0]?.textContent,
        gap: Math.abs((input.labels?.[0]?.getBoundingClientRect().top ?? -99) - input.getBoundingClientRect().top),
      })));
    expect(gaps.length).toBeGreaterThan(10);
    expect(gaps.filter(({ gap }) => gap > 1)).toEqual([]);
  }
});

test("an edit shows up in another open tab without a refresh", async ({ page, context }) => {
  const other = await context.newPage();
  await open(page, "/house/P021");
  await open(other, "/");
  const before = await cardScore(other, "P021").textContent();
  await box(page, "Repairs").fill("150000");
  await expect(cardScore(other, "P021")).not.toHaveText(before ?? "");
  await expect(card(other, "P021")).toContainText("Adjusted");
});

test("a change that failed to save is sent on the next visit", async ({ page, browser }) => {
  await open(page, "/house/P021");
  await page.route("**/api/**", (route) => route.abort());
  await box(page, "Repairs").fill("50000");
  await expect(page.getByRole("button", { name: "Couldn't save, retry" })).toBeVisible();
  await page.goto("about:blank");
  await page.unroute("**/api/**");
  await open(page, "/");
  await expectSaved(page);

  // The same visitor with an empty browser can only get it from the server.
  const context = await browser.newContext({ storageState: { cookies: await page.context().cookies(), origins: [] } });
  const elsewhere = await context.newPage();
  await open(elsewhere, "/house/P021");
  await expect(box(elsewhere, "Repairs")).toHaveValue("$50,000");
  await rememberVisitor(context);
  await context.close();
});
