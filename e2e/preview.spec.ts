import { expect, type Page } from "@playwright/test";
import { answer, card, expectSaved, measure, money, open, openPreview, percent, preview, property, shortlistButton, showFilters, test, unfold } from "./helpers";

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

test("a quick look shows both options, the flags and a way to the full analysis", async ({ page }) => {
  await open(page, "/");
  await openPreview(page, "P021");
  const sheet = preview(page);
  await expect(sheet).toHaveAccessibleName(property("P021").address);
  const a = answer("P021");
  for (const text of [money(a.flipProfit), percent(a.flipReturn), money(a.flipCashIn), money(a.rentalProfit / 12), money(a.rentalProfit), percent(a.rentalReturn), money(a.rentalCashIn)]) {
    await expect(sheet).toContainText(text);
  }
  await expect(sheet).toContainText("Unusually high flip return");
  await expect(sheet.getByRole("heading", { name: "Both competitive" })).toBeVisible();
  await sheet.getByText("How we compare holding and selling").click();
  await expect(measure(sheet, "Annual hold return")).toHaveText("10.9%");
  await expect(measure(sheet, "Annual reinvestment return")).toHaveText("10.0%");
  await expect(sheet).toContainText("Rankings use stress-adjusted scores");
  await sheet.getByRole("link", { name: "Full analysis" }).click();
  await expect(page).toHaveURL(/\/house\/P021$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(property("P021").address);
});

test("it shows both options even when the list shows one", async ({ page }) => {
  await open(page, "/?strategy=flip");
  await openPreview(page, "P021");
  await expect(preview(page)).toContainText(money(answer("P021").rentalProfit));
});

for (const [name, close] of [
  ["Close", (page: Page) => preview(page).getByRole("button", { name: "Close" }).click()],
  ["Escape", (page: Page) => page.keyboard.press("Escape")],
  ["the back button", (page: Page) => page.goBack()],
] as const) {
  test(`${name} closes it with the scroll, filters and focus where they were`, async ({ page }) => {
    await open(page, "/?strategy=flip&beds=2");
    await unfold(page);
    const link = card(page, "P018").getByRole("link");
    await link.scrollIntoViewIfNeeded();
    const before = await scrollY(page);
    expect(before).toBeGreaterThan(100);
    await link.click();
    await expect(preview(page)).toBeVisible();
    await expect(page).toHaveURL(/preview=P018/);
    await close(page);
    await expect(preview(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\?strategy=flip&beds=2$/);
    await expect(link).toBeFocused();
    expect(Math.abs((await scrollY(page)) - before)).toBeLessThanOrEqual(2);
  });
}

test("the back button after closing it leaves the page, not into the preview again", async ({ page }) => {
  await open(page, "/settings");
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await openPreview(page, "P021");
  await preview(page).getByRole("button", { name: "Close" }).click();
  await expect(preview(page)).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/settings$/);
});

test("going to the full analysis and back brings the preview back", async ({ page }) => {
  await open(page, "/");
  await openPreview(page, "P004");
  await preview(page).getByRole("link", { name: "Full analysis" }).click();
  await expect(page).toHaveURL(/\/house\/P004$/);
  await page.goBack();
  await expect(preview(page)).toHaveAccessibleName(property("P004").address);
  await preview(page).getByRole("button", { name: "Close" }).click();
  await expect(preview(page)).toHaveCount(0);
});

test("a house can be shortlisted from it, and the list agrees", async ({ page }) => {
  await open(page, "/");
  await openPreview(page, "P011");
  await preview(page).getByRole("button", { name: `Shortlist ${property("P011").address}` }).click();
  await expect(preview(page).getByRole("button", { name: `Shortlist ${property("P011").address}` })).toHaveAttribute("aria-pressed", "true");
  await preview(page).getByRole("button", { name: "Close" }).click();
  await expect(preview(page)).toHaveCount(0);
  await expect(shortlistButton(page, "P011")).toHaveAttribute("aria-pressed", "true");
  await expectSaved(page);
});

test("the star on a card does not open the preview", async ({ page }) => {
  await open(page, "/");
  await shortlistButton(page, "P021").click();
  await expect(shortlistButton(page, "P021")).toHaveAttribute("aria-pressed", "true");
  await expect(preview(page)).toHaveCount(0);
});

test("keyboard focus stays inside while it is open", async ({ page, isMobile }) => {
  test.skip(isMobile, "Tab is a keyboard check.");
  await open(page, "/");
  await card(page, "P021").getByRole("link").press("Enter");
  await expect(preview(page)).toBeVisible();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.closest("[role=dialog]") !== null || document.activeElement?.hasAttribute("data-base-ui-focus-guard"))).toBe(true);
  }
});

test("an address with an unknown house just shows the list", async ({ page }) => {
  await open(page, "/?preview=NOPE");
  await expect(preview(page)).toHaveCount(0);
  await unfold(page);
  await expect(page.getByRole("article")).toHaveCount(30);
});

test("it fits on the narrowest phone, with its buttons in reach", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, "/?preview=P021");
  await expect(preview(page).getByRole("link", { name: "Full analysis" })).toBeInViewport({ ratio: 1 });
  await expect(preview(page).getByRole("button", { name: "Close" })).toBeInViewport({ ratio: 1 });
  expect(await preview(page).evaluate((el) => [...el.querySelectorAll("*")].some((node) => node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX === "auto"))).toBe(false);
  await preview(page).getByRole("button", { name: "Close" }).click();
  await expect(preview(page)).toHaveCount(0);
  await showFilters(page);
  await expect(page.getByLabel("City", { exact: true })).toBeVisible();
});
