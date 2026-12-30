import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { allHouses, box, card, disclosure, expectSaved, open, openUnfolded, preview, property, saveToShortlist, shortlistButton, showFilters, slider, test } from "./helpers";

const PAGES = { Deals: "/", "filtered Deals": "/?type=Duplex", "a good house": "/house/P021", "a losing house": "/house/P010", Settings: "/settings",
  Shortlist: "/shortlist", "an unknown house": "/house/NOPE",
  "the quick preview": "/?preview=P021", "flips only": "/?strategy=flip", "a cash limit": "/?cash=170000", Compare: "/compare?houses=P021,P023,P004" };

/** Collects console errors, crashes and failed requests. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(`console: ${message.text()}`));
  page.on("pageerror", (error) => problems.push(`crash: ${error.message}`));
  page.on("response", (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));
  page.on("requestfailed", (request) => {
    // Leaving a page cancels the links Next.js was loading ahead of time.
    if (!request.url().includes("_rsc=")) problems.push(`failed: ${request.url()}`);
  });
  return problems;
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [name, path] of Object.entries(PAGES)) {
  test(`${name}: no errors, no sideways scrolling, one h1, every input labelled`, async ({ page }) => {
    const problems = watch(page);
    if (path === "/shortlist") await saveToShortlist(page, ["P021", "P017", "P010", "P030"]);
    await openUnfolded(page, path);
    // The preview hides the page behind it from screen readers, so count the elements themselves.
    await expect(page.locator("h1")).toHaveCount(1);
    for (const width of [360, 375, 390, 430, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await sideways(page), `${width}px`).toBeLessThanOrEqual(0);
    }
    const unlabelled = await page.locator("input, select, textarea").evaluateAll((inputs) =>
      (inputs as HTMLInputElement[]).filter((i) => !i.labels?.length && !i.getAttribute("aria-label")).map((i) => i.outerHTML));
    expect(unlabelled).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test("changed values and long numbers fit at 360px", async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await openUnfolded(page, "/house/P021");
  for (const [name, value] of [["Purchase price", "4999999"], ["Resale value", "4999999"], ["Repairs", "1999999"], ["Rent", "49999"]]) await box(page, name).fill(value);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await expectSaved(page);
  expect(problems).toEqual([]);
});

test("every internal link leads to the right page", async ({ page }) => {
  await saveToShortlist(page, ["P021", "P023"]);
  const links = new Set<string>();
  for (const path of ["/", "/house/P021", "/settings", "/shortlist", "/compare?houses=P021,P023", "/nope"]) {
    await openUnfolded(page, path);
    for (const href of await page.locator("a[href^='/']").evaluateAll((all) => all.map((a) => a.getAttribute("href") ?? ""))) links.add(href);
  }
  expect([...links].sort()).toEqual(["/", "/compare?houses=P021,P023", "/settings", "/settings#scoring", "/settings#warnings", "/shortlist", ...allHouses.map((h) => `/house/${h.id}`)].sort());
  await Promise.all([...links].map(async (href) => {
    const response = await page.request.get(href);
    expect(response.status(), href).toBe(200);
    const id = href.match(/^\/house\/(.+)/)?.[1];
    if (id) expect(await response.text(), href).toContain(property(id).address);
  }));
});

test("the main links work by pressing them", async ({ page }) => {
  await open(page, "/");
  // Anywhere on the card opens the quick look, not only the address.
  await card(page, "P004").click({ position: { x: 20, y: 20 } });
  await preview(page).getByRole("link", { name: "Full analysis" }).click();
  await expect(page).toHaveURL(/\/house\/P004$/);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await page.getByRole("link", { name: "Shortlist", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Shortlist" })).toBeVisible();
  await page.getByRole("link", { name: "Deal Ranker" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
});

test("a house opens in a new tab like any link", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "Phones do this with a long press, which is up to the browser.");
  await open(page, "/");
  const opened = context.waitForEvent("page");
  await card(page, "P004").getByRole("link").click({ modifiers: ["ControlOrMeta"] });
  await expect(await opened).toHaveURL(/\/house\/P004$/);
  await expect(preview(page)).toHaveCount(0);
});

test("external links are the ones in the spec and open safely", async ({ page }) => {
  const spec = readFileSync("docs/SPEC.md", "utf8");
  const seen = new Set<string>();
  for (const path of ["/settings", "/house/P021", "/house/P017"]) {
    await openUnfolded(page, path);
    const links = await page.locator("a[href^='http']").evaluateAll((all) =>
      (all as HTMLAnchorElement[]).map((a) => ({ href: a.getAttribute("href") ?? "", target: a.target, rel: a.rel })));
    for (const { href, target, rel } of links) {
      expect(new URL(href).protocol).toBe("https:");
      expect(spec).toContain(href);
      expect({ target, rel }).toEqual({ target: "_blank", rel: "noreferrer" });
      seen.add(href);
    }
  }
  const inSpec = [...spec.split("## Defaults")[1].split("## \"Verify\"")[0].matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]);
  expect([...seen].sort()).toEqual([...new Set(inSpec)].sort());
});

test("every shortlist button on Deals works", async ({ page }) => {
  await open(page, "/");
  for (const { id } of allHouses) await shortlistButton(page, id).click();
  await expect(page.getByRole("button", { name: /^Shortlist /, pressed: true })).toHaveCount(30);
});

test("every line in the breakdown leads to the slider behind it", async ({ page }) => {
  await open(page, "/house/P021");
  const lines = {
    Flip: { "Resale value": "Resale value", "Selling costs": "Selling costs", "Purchase price": "Purchase price", Repairs: "Repairs", "Buying costs": "Buying costs", "Holding costs": "Holding time" },
    Rental: { "Yearly rent": "Rent", Vacancy: "Vacancy", Management: "Management", Maintenance: "Maintenance", "Property tax": "Property tax", Insurance: "Insurance", "Purchase price": "Purchase price", Repairs: "Repairs", "Buying costs": "Buying costs" },
  };
  for (const [tab, targets] of Object.entries(lines)) {
    const sum = disclosure(page, `${tab} calculation`);
    await sum.locator("summary").click();
    const buttons = sum.getByRole("button");
    await expect(buttons).toHaveCount(Object.keys(targets).length);
    for (const [line, target] of Object.entries(targets)) {
      await buttons.filter({ hasText: new RegExp(`^${line}`) }).click();
      await expect(slider(page, target)).toBeFocused();
      await expect(box(page, target)).toBeInViewport({ ratio: 1 });
    }
  }
});

/** Presses Tab and describes what has focus: can it be seen, and does it look focused? */
async function step(page: Page, key: string) {
  await page.keyboard.press(key);
  // The focus ring is drawn with the next frame.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    // A slider's real input is invisible, so look at the thumb around it. A card's link marks the whole card.
    const seen = (el.matches("input[type=range]") ? el.parentElement : el.matches("article h3 a") ? el.closest("article") : el) ?? el;
    const box = seen.getBoundingClientRect();
    const covered = [0.1, 0.5, 0.9].every((part) => {
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height * part);
      return !top || top.closest(".sticky, nav") !== el.closest(".sticky, nav");
    });
    const marked = [el, seen].some((node) => {
      const style = getComputedStyle(node);
      const ring = style.boxShadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(, )?/g, "");
      return (ring !== "" && ring !== "none") || (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0);
    });
    return { name: `${el.tagName} ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}`, covered, marked };
  });
}

for (const path of ["/", "/house/P021", "/settings", "/shortlist", "/compare?houses=P021,P023,P004"]) {
  test(`keyboard focus is always visible on ${path}`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Tab is a keyboard check. The phones cover touch instead.");
    if (path === "/shortlist") await saveToShortlist(page, ["P021", "P017", "P010", "P030"]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openUnfolded(page, path);
    const covered = new Set<string>();
    const unmarked = new Set<string>();
    for (const key of [...Array(40).fill("Tab"), ...Array(35).fill("Shift+Tab")]) {
      const focus = await step(page, key);
      if (focus?.covered) covered.add(focus.name);
      if (focus && !focus.marked) unmarked.add(focus.name);
    }
    expect.soft([...unmarked], "focused without any visible mark").toEqual([]);
    expect.soft([...covered], "focused while hidden behind the sticky header").toEqual([]);
  });
}

for (const path of ["/", "/house/P021", "/settings", "/shortlist", "/compare?houses=P021,P023,P004"]) {
  test(`touch targets are at least 44px on ${path}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "Touch targets matter on phones.");
    if (path === "/shortlist") await saveToShortlist(page, ["P021", "P017", "P010", "P030"]);
    await openUnfolded(page, path);
    if (path === "/") await showFilters(page);
    const small = await page.locator("a, button, summary, select, input[type=text], input[type=range]:not([data-slot] *), input:not([type]), label:has(input), [data-slot=slider]").evaluateAll((all) =>
      all.flatMap((el) => {
        const box = el.getBoundingClientRect();
        // The skip link only appears on keyboard focus. A card's link covers the whole card.
        if (box.width === 0 || el.classList.contains("sr-only") || el.matches("article h3 a")) return [];
        return box.width < 43.9 || box.height < 43.9 ? [`${el.textContent?.trim()} ${Math.round(box.width)}x${Math.round(box.height)}`] : [];
      }));
    expect(small).toEqual([]);
  });
}

test("touch targets are at least 44px in the quick preview", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Touch targets matter on phones.");
  await open(page, "/?preview=P021");
  for (const target of await preview(page).locator("a, button").all()) {
    const size = await target.boundingBox();
    // The guards that keep keyboard focus inside have no size.
    if (size && size.width > 1) expect(Math.min(size.width, size.height), await target.innerText()).toBeGreaterThanOrEqual(43.9);
  }
});
