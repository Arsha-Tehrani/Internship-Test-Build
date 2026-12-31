import { expect } from "@playwright/test";
import { box, field, open, openPreview, preview, test } from "./helpers";

test("browser back preserves the draft until the investor decides", async ({ page }) => {
  await open(page, "/?strategy=rental");
  await openPreview(page, "P021");
  await preview(page).getByRole("link", { name: "Full analysis" }).click();
  await page.getByRole("tab", { name: "Assumptions" }).click();
  await box(page, "Repairs").fill("42000");
  await expect(page.getByRole("button", { name: "Apply changes" })).toBeEnabled();
  await page.evaluate(() => history.back());
  const dialog = page.getByRole("dialog", { name: "Unsaved changes" });
  await dialog.getByRole("button", { name: "Continue editing" }).click();
  await expect(page).toHaveURL(/house\/P021/);
  await expect(box(page, "Repairs")).toHaveValue("$42,000");
  await expect(page.getByRole("button", { name: "Apply changes" })).toBeEnabled();
  await page.evaluate(() => history.back());
  await dialog.getByRole("button", { name: "Discard changes" }).click();
  await expect(page).toHaveURL(/strategy=rental.*preview=P021/);
  await expect(preview(page)).toBeVisible();
});

test("a vertical swipe starting on the price slider scrolls without editing", async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== "chromium" || !isMobile, "Requires the mobile Chromium touch protocol.");
  await open(page, "/house/P021");
  await page.getByRole("tab", { name: "Assumptions" }).click();
  const name = "Assumed purchase price";
  const track = field(page, name).locator("[data-slot=slider]");
  await track.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const before = await page.evaluate(() => scrollY);
  const area = (await track.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const finger = (offset: number) => [{ x: area.x + area.width * 0.8, y: area.y + 18 - offset }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: finger(0) });
  for (const offset of [6, 18, 40, 70, 105, 130]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: finger(offset) });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 30);
  await expect(box(page, name)).toHaveValue("$189,000");
  await expect(page.getByRole("button", { name: "Apply changes" })).toBeHidden();
});

test("the cash limit follows a preview into draft edits", async ({ page }) => {
  await open(page, "/?cash=220000");
  await openPreview(page, "P021");
  await expect(preview(page)).toContainText("Rental preferred");
  await preview(page).getByRole("link", { name: "Full analysis" }).click();
  await expect(page).toHaveURL(/house\/P021\?cash=220000/);
  await expect(page.getByRole("main")).toContainText("Cash limit $220,000");
  await page.getByRole("tab", { name: "Assumptions" }).click();
  await box(page, "Repairs").fill("45000");
  await expect(page.getByRole("main")).toContainText("Not ranked");
  await expect(page.getByRole("region", { name: "Results at a glance" })).toContainText("Over cash limit");
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(page.getByRole("main")).toContainText("Rank #");
});
