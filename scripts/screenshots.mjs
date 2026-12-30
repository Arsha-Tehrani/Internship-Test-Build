// Takes pictures of each page at phone and desktop width, all at the same time.
// Usage: node scripts/screenshots.mjs <base url> <output folder>
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [base = "http://localhost:3100", out = "test-results/screens"] = process.argv.slice(2);
const openAll = (page) => page.evaluate(() => document.querySelectorAll("main details").forEach((row) => (row.open = true)));

/** Name, address, what to do first, and whether to take only what fits on the screen. */
const shots = [
  ["deals", "/"],
  ["deals-first-screen", "/", null, true],
  ["deals-flip", "/?strategy=flip", null, true],
  ["deals-cash", "/?cash=170000", null, true],
  ["preview", "/?preview=P021", (page) => page.getByRole("dialog").waitFor(), true],
  ["house", "/house/P021"],
  ["house-open", "/house/P021", openAll],
  ["house-below", "/house/P010"],
  ["settings", "/settings"],
  ["settings-open", "/settings", openAll],
  ["shortlist", "/shortlist"],
  ["compare", "/compare?houses=P021,P023,P004"],
  ["missing", "/house/NOPE"],
];
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
await Promise.all(
  [390, 1440].map(async (width) => {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const setup = await context.newPage();
    await setup.goto(base, { waitUntil: "networkidle" });
    for (const button of (await setup.getByRole("button", { name: /^Shortlist / }).all()).slice(0, 4)) await button.click();
    await setup.waitForLoadState("networkidle");
    await setup.close();
    // A few at a time, so the app server isn't swamped.
    const queue = [...shots];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        for (let shot = queue.shift(); shot; shot = queue.shift()) {
          const [name, path, prepare, screenOnly] = shot;
          const page = await context.newPage();
          page.on("console", (message) => message.type() === "error" && name !== "missing" && console.log(`${name} at ${width}px: ${message.text()}`));
          await page.goto(base + path, { waitUntil: "networkidle" });
          if (prepare) await prepare(page);
          await page.waitForTimeout(400);
          await page.screenshot({ path: `${out}/${name}-${width}.png`, fullPage: !screenOnly });
          const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          if (wide > 0) console.log(`${name} at ${width}px scrolls sideways by ${wide}px`);
          await page.close();
        }
      }),
    );
  }),
);
await browser.close();
