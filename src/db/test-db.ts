import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

/** For tests only: a real Postgres inside the test process, with the committed migrations applied. */
export async function createTestDb() {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: "src/db/migrations" });
  return db;
}
