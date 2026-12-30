import { getTableColumns, sql } from "drizzle-orm";
import type { Listing } from "@/lib/deal";
import type { Db } from "./client";
import { listings } from "./schema";

/** Adds or updates listings. Never deletes one, because that would delete visitors' changes to it. */
export async function seedListings(db: Db, rows: Listing[]): Promise<void> {
  const newValues = Object.fromEntries(
    Object.entries(getTableColumns(listings))
      .filter(([key]) => key !== "id")
      .map(([key, column]) => [key, sql`excluded.${sql.identifier(column.name)}`]),
  );
  await db.insert(listings).values(rows).onConflictDoUpdate({ target: listings.id, set: newValues });
}
