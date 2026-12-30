import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { runDbScript } from "@/db/script";

void runDbScript("Migrate", async (db) => {
  await migrate(db as NeonHttpDatabase, { migrationsFolder: "src/db/migrations" });
  return "the database is up to date.";
});
