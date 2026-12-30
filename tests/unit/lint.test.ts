import { ESLint } from "eslint";
import { expect, test } from "vitest";

test("lint skips what the browser tests write, but not the code", async () => {
  const eslint = new ESLint();
  const skipped = (file: string) => eslint.isPathIgnored(file);
  expect(await skipped("playwright-report/trace/index.js")).toBe(true);
  expect(await skipped("test-results/probe.mjs")).toBe(true);
  expect(await skipped("src/app/page.tsx")).toBe(false);
  expect(await skipped("e2e/helpers.ts")).toBe(false);
}, 20_000);
