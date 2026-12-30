import { existsSync } from "node:fs";

const hostOf = (url: string) => new URL(url).hostname.replace("-pooler", "");

/**
 * The database this run saves to, so the cleanup deletes from the right one.
 * Stops the run when it isn't clear which that is, or when a normal run would use the live site's database.
 */
export function testDatabase(): string {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { DATABASE_URL, LIVE_DATABASE_URL, E2E_LIVE } = process.env;
  if (E2E_LIVE === "1") {
    if (!LIVE_DATABASE_URL) throw new Error("Add LIVE_DATABASE_URL to .env.local, or the tests can't clean up after themselves.");
    return LIVE_DATABASE_URL;
  }
  if (!DATABASE_URL) throw new Error("Add DATABASE_URL to .env.local.");
  if (LIVE_DATABASE_URL && hostOf(DATABASE_URL) === hostOf(LIVE_DATABASE_URL)) {
    throw new Error("DATABASE_URL is the live site's database. Point it at the development branch.");
  }
  return DATABASE_URL;
}
