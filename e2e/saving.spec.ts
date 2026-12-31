import { expect, type Page } from "@playwright/test";
import { box, expectSaved, open, refresh, saveStatus, shortlistButton, test, unfold } from "./helpers";
import { rememberVisitor } from "./support/neon-visitors";

const repairs = (page: Page) => page.locator("#field-repairs").getByRole("textbox");
const apply = (page: Page) => page.getByRole("button", { name: "Apply changes", exact: true }).click();

async function assumptions(page: Page) {
  await page.getByRole("tab", { name: "Assumptions" }).click();
  await unfold(page);
}

async function edit(page: Page) {
  await open(page, "/house/P021");
  await assumptions(page);
}

for (const [name, fail] of [["the server fails", 500], ["the connection drops", 0]] as const) {
  test(`when ${name} it says so, and retry saves the change`, async ({ page }) => {
    await edit(page);
    await page.route("**/api/**", (route) => (fail ? route.fulfill({ status: fail }) : route.abort()));
    await repairs(page).fill("50000");
    await apply(page);
    const retry = page.getByRole("button", { name: "Couldn't save, retry" });
    await expect(retry).toBeVisible();
    await page.unroute("**/api/**");
    await retry.click();
    await expectSaved(page);
    await refresh(page);
    await assumptions(page);
    await expect(repairs(page)).toHaveValue("$50,000");
  });
}

test("a retry that fails again still offers a retry", async ({ page }) => {
  await open(page, "/settings");
  await page.route("**/api/**", (route) => route.abort());
  await box(page, "Minimum flip ROI").fill("12");
  const retry = page.getByRole("button", { name: "Couldn't save, retry" });
  await retry.click();
  await expect(retry).toBeVisible();
});

test("quick changes end with the last value saved, even when the first save is slow", async ({ page }) => {
  await edit(page);
  const sent: number[] = [];
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/houses/**", async (route) => {
    sent.push(route.request().postDataJSON().changes.repairs);
    if (sent.length === 1) await held;
    await route.continue();
  });
  await repairs(page).fill("30000");
  await apply(page);
  await expect.poll(() => sent).toEqual([30000]);
  for (const value of ["35000", "40000", "45000"]) await repairs(page).fill(value);
  await apply(page);
  await expect(saveStatus(page)).toHaveText("Saving");
  release();
  await expectSaved(page);
  expect(sent.at(-1)).toBe(45000);
  await refresh(page);
  await assumptions(page);
  await expect(repairs(page)).toHaveValue("$45,000");
});

test("a delayed adjustment cannot overwrite a subsequent property reset", async ({ page }) => {
  await edit(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let requests = 0;
  await page.route("**/api/houses/**", async (route) => {
    if (++requests === 1) await held;
    await route.continue();
  });
  await repairs(page).fill("51000");
  await apply(page);
  try {
    await expect.poll(() => requests).toBe(1);
    await page.getByRole("button", { name: "Reset property" }).click();
    await expect(repairs(page)).toHaveValue("$27,000");
    await apply(page);
  } finally {
    release();
  }
  await expectSaved(page);
  await refresh(page);
  await assumptions(page);
  await expect(repairs(page)).toHaveValue("$27,000");
});

test("a change made right before refreshing is not lost", async ({ page }) => {
  await edit(page);
  await repairs(page).fill("50000");
  await apply(page);
  await refresh(page);
  await assumptions(page);
  await expect(repairs(page)).toHaveValue("$50,000");
});

test("a house shortlisted right before refreshing is not lost", async ({ page }) => {
  // The save races the refresh, so one try could pass by luck.
  for (const id of ["P021", "P023", "P004", "P029", "P011", "P024", "P017", "P022"]) {
    await open(page, `/house/${id}`);
    await shortlistButton(page, id).click();
    await refresh(page);
    await expect(shortlistButton(page, id)).toHaveAttribute("aria-pressed", "true");
  }
});

test("a change made right before leaving the site is not lost", async ({ page }) => {
  await open(page, "/settings");
  await box(page, "Minimum flip ROI").fill("12");
  await page.goto("about:blank");
  await expect(async () => {
    await open(page, "/settings");
    await expect(box(page, "Minimum flip ROI")).toHaveValue("12%", { timeout: 500 });
  }).toPass({ timeout: 5000 });
});

test("a change made right before opening another page in the app is not lost", async ({ page }) => {
  await edit(page);
  await repairs(page).fill("50000");
  await apply(page);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expectSaved(page);
  await edit(page);
  await expect(repairs(page)).toHaveValue("$50,000");
});

test("a number typed before the page has finished loading is used, not ignored", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Playwright can't type in WebKit while the scripts are held back.");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/*.js", async (route) => {
    await held;
    await route.continue();
  });
  // A slow connection: the page is visible, its scripts are still on the way.
  await page.goto("/settings", { waitUntil: "commit" });
  await box(page, "Minimum flip ROI").fill("12");
  release();
  await expect(box(page, "Minimum flip ROI")).toHaveValue(/^12%?$/);
  await expectSaved(page);
  await refresh(page);
  await expect(box(page, "Minimum flip ROI")).toHaveValue("12%");
});

test("two tabs don't wipe out each other's changes", async ({ page, context }) => {
  const other = await context.newPage();
  await open(page, "/settings");
  await open(other, "/settings");
  await box(page, "Minimum flip ROI").fill("15");
  await expectSaved(page);
  await box(other, "Minimum annual rental return").fill("6");
  await expectSaved(other);
  await refresh(page);
  await expect(box(page, "Minimum annual rental return")).toHaveValue("6%");
  await expect(box(page, "Minimum flip ROI")).toHaveValue("15%");
});

test("two visitors can't see each other's changes", async ({ page, browser }) => {
  const context = await browser.newContext();
  const other = await context.newPage();
  await edit(page);
  await edit(other);
  await repairs(page).fill("50000");
  await apply(page);
  await shortlistButton(page, "P021").click();
  await expectSaved(page);
  await repairs(other).fill("70000");
  await apply(other);
  await expectSaved(other);
  await refresh(page);
  await assumptions(page);
  await refresh(other);
  await assumptions(other);
  await expect(repairs(page)).toHaveValue("$50,000");
  await expect(repairs(other)).toHaveValue("$70,000");
  await expect(shortlistButton(other, "P021")).toHaveAttribute("aria-pressed", "false");
  const [mine] = await page.context().cookies();
  const [theirs] = await context.cookies();
  expect(mine).toMatchObject({ name: "visitor_id", httpOnly: true, sameSite: "Lax" });
  expect(mine.value).not.toBe(theirs.value);
  await rememberVisitor(context);
  await context.close();
});
