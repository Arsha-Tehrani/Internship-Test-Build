import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import type { BrowserContext } from "@playwright/test";

/** Kept until the rows are gone, so if a run is cut short the next one cleans up after it. */
const FILE = "e2e/.neon-visitors";

/** Only does something in a run against the real database. */
export async function rememberVisitor(context: BrowserContext) {
  if (process.env.E2E_NEON !== "1") return;
  const id = (await context.cookies()).find((cookie) => cookie.name === "visitor_id")?.value;
  if (id) appendFileSync(FILE, `${id}\n`);
}

export const rememberedVisitors = () => (existsSync(FILE) ? [...new Set(readFileSync(FILE, "utf8").split("\n").filter(Boolean))] : []);
export const forgetVisitors = () => writeFileSync(FILE, "");
