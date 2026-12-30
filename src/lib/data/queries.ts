import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { listingOverrides, listings, shortlistItems, visitorSettings } from "@/db/schema";
import type { HouseChanges, Listing, SettingsChanges } from "@/lib/deal";
import { readHouse, readSettings } from "./changes";
import type { VisitorData } from "./contract";

export function loadListings(db: Db): Promise<Listing[]> {
  return db.select().from(listings).orderBy(asc(listings.id));
}

export async function loadAddress(db: Db, listingId: string): Promise<string | null> {
  const [found] = await db.select({ address: listings.address }).from(listings).where(eq(listings.id, listingId));
  return found?.address ?? null;
}

export async function loadVisitor(db: Db, visitorId: string): Promise<VisitorData> {
  const [settings, houses, shortlist] = await Promise.all([
    db.select().from(visitorSettings).where(eq(visitorSettings.visitorId, visitorId)),
    db.select().from(listingOverrides).where(eq(listingOverrides.visitorId, visitorId)),
    db.select().from(shortlistItems).where(eq(shortlistItems.visitorId, visitorId))
      .orderBy(asc(shortlistItems.createdAt), asc(shortlistItems.listingId)),
  ]);
  return {
    settings: readSettings(settings[0]?.changes),
    houses: Object.fromEntries(
      houses.map((row) => [row.listingId, readHouse(row.changes)] as const)
        .filter(([, changes]) => Object.keys(changes).length > 0),
    ),
    shortlist: shortlist.map((row) => row.listingId),
  };
}

export async function listingExists(db: Db, listingId: string): Promise<boolean> {
  // Postgres text can't hold a zero byte and would answer with an error.
  if (listingId.includes("\0")) return false;
  const found = await db.select({ id: listings.id }).from(listings).where(eq(listings.id, listingId));
  return found.length > 0;
}

// The two saves below ignore an edit older than the stored one, in a single statement so two saves
// at once can't both pass the check. A full reset stores {} instead of deleting the row,
// because the row's time is what stops a late older save from bringing the old values back.

export async function saveSettings(db: Db, visitorId: string, changes: SettingsChanges, editedAt: Date): Promise<void> {
  await db.insert(visitorSettings).values({ visitorId, changes, updatedAt: editedAt }).onConflictDoUpdate({
    target: visitorSettings.visitorId,
    set: { changes: sql`excluded.changes`, updatedAt: sql`excluded.updated_at` },
    setWhere: sql`${visitorSettings.updatedAt} <= excluded.updated_at`,
  });
}

export async function saveHouse(
  db: Db, visitorId: string, listingId: string, changes: HouseChanges, editedAt: Date,
): Promise<void> {
  await db.insert(listingOverrides).values({ visitorId, listingId, changes, updatedAt: editedAt }).onConflictDoUpdate({
    target: [listingOverrides.visitorId, listingOverrides.listingId],
    set: { changes: sql`excluded.changes`, updatedAt: sql`excluded.updated_at` },
    setWhere: sql`${listingOverrides.updatedAt} <= excluded.updated_at`,
  });
}

export async function addToShortlist(db: Db, visitorId: string, listingId: string): Promise<void> {
  await db.insert(shortlistItems).values({ visitorId, listingId }).onConflictDoNothing();
}

export async function removeFromShortlist(db: Db, visitorId: string, listingId: string): Promise<void> {
  await db.delete(shortlistItems)
    .where(and(eq(shortlistItems.visitorId, visitorId), eq(shortlistItems.listingId, listingId)));
}
