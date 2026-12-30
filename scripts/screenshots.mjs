// Takes a full-page picture of each page at phone and desktop width.
// Usage: node scripts/screenshots.mjs <base url> <output folder>
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [base = "http://localhost:3100", out = "test-results/screens"] = process.argv.slice(2);
const pages = { deals: "/", house: "/house/P021", settings: "/settings", shortlist: "/shortlist", missing: "/house/NOPE" };
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
await Promise.all(
  [390, 1440].map(async (width) => {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } });
    for (const [name, path] of Object.entries(pages)) {
      await page.goto(base + path, { waitUntil: "networkidle" });
      await page.screenshot({ path: `${out}/${name}-${width}.png`, fullPage: true });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (wide > 0) console.log(`${name} at ${width}px scrolls sideways by ${wide}px`);
    }
  }),
);
await browser.close();
