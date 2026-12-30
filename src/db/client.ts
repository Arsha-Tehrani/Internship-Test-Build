import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

/** Any Postgres driver, so tests can pass an in-process database. */
export type Db = PgDatabase<PgQueryResultHKT>;

/** Has its own name because the app logs only error names. The message never includes the value. */
export class DatabaseUrlError extends Error {
  override name = "DatabaseUrlError";
}

let db: Db | null = null;

/** Connects on first use, so the app builds without DATABASE_URL. */
export function getDb(): Db {
  if (db) return db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new DatabaseUrlError("DATABASE_URL is not set. Add it to .env.local or to the hosting settings.");
  if (!isPostgresUrl(url)) throw new DatabaseUrlError("DATABASE_URL is not a valid Postgres connection string.");
  return (db = drizzle(neon(url, { fetchOptions: { cache: "no-store" } })));
}

/** Checked here because the driver accepts any text and only fails on the first query. */
function isPostgresUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, username, hostname, pathname } = new URL(value);
  return /^postgres(ql)?:$/.test(protocol) && username !== "" && hostname !== "" && pathname.length > 1;
}
