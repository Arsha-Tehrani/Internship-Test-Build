import { expect, type Page } from "@playwright/test";
import { open, refresh, showFilters, strategy, test } from "./helpers";

const toggle = (page: Page) => page.getByRole("button", { name: "Dark mode" });
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const LIGHT = "rgb(247, 248, 250)", DARK = "rgb(13, 20, 32)";

test("dark mode is off at first, follows her to every page, and survives a refresh without a white flash", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await open(page, "/");
  expect(await background(page)).toBe(LIGHT);
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  expect(await background(page)).toBe(DARK);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  expect(await background(page)).toBe(DARK);
  // Checked as soon as there is a body, before any of the app's scripts have run.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body?.children.length) return;
      observer.disconnect();
      requestAnimationFrame(() => { (window as { first?: boolean }).first = document.documentElement.classList.contains("dark"); });
    }).observe(document, { childList: true, subtree: true });
  });
  await refresh(page);
  expect(await page.evaluate(() => (window as { first?: boolean }).first)).toBe(true);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  await toggle(page).click();
  await refresh(page);
  expect(await background(page)).toBe(LIGHT);
  expect(errors).toEqual([]);
});

/** How many different heights or opacities something passes through. One jump would be two. */
const steps = (page: Page, selector: string, act: string, value: "height" | "opacity") =>
  page.evaluate(async ([selector, act, value]) => {
    const seen = new Set<string>();
    const target = () => document.querySelector(selector);
    (document.querySelector(act) as HTMLElement).click();
    const start = performance.now();
    while (performance.now() - start < 400) {
      const box = target();
      if (box) seen.add(value === "height" ? String(Math.round(box.getBoundingClientRect().height)) : getComputedStyle(box).opacity);
      await new Promise(requestAnimationFrame);
    }
    return seen.size;
  }, [selector, act, value] as const);

test("tabs fade in, and sections open and close gradually", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Other browsers fade a section without the change in height.");
  await open(page, "/house/P021");
  expect(await steps(page, "#panel-Analysis", "#tab-Analysis", "opacity")).toBeGreaterThan(3);
  const row = "#panel-Analysis details", summary = `${row} summary`;
  expect(await steps(page, row, summary, "height")).toBeGreaterThan(3);
  await expect(page.locator(row).first()).toHaveAttribute("open");
  expect(await steps(page, row, summary, "height")).toBeGreaterThan(3);
  await expect(page.locator(row).first()).not.toHaveAttribute("open");
});

test("the edit box fades out, then is gone, and focus goes back", async ({ page, browserName }) => {
  await open(page, "/house/P021");
  const opener = page.getByRole("button", { name: "Edit Repairs" });
  await opener.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  // Safari never focuses a button that was clicked, so there is nothing to go back to.
  if (browserName === "chromium") await expect(opener).toBeFocused();
  await expect(page.locator("dialog")).toHaveCount(0);
  await opener.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("with reduced motion nothing moves, and everything still works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/house/P021");
  await page.getByRole("tab", { name: "Analysis" }).click();
  expect(await page.locator("#panel-Analysis").evaluate((panel) => getComputedStyle(panel).animationName)).toBe("none");
  await open(page, "/");
  await showFilters(page);
  await strategy(page, "Rental").click();
  await expect(strategy(page, "Rental")).toBeChecked();
});
