import { asc, eq } from "drizzle-orm";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import properties from "../../data/properties.json";
import { parseSeed } from "@/lib/seed-data";
import { DatabaseUrlError, getDb, type Db } from "./client";
import { listingOverrides, listings, shortlistItems, visitorSettings } from "./schema";
import { safeMessage } from "./script";
import { seedListings } from "./seed";
import { createTestDb } from "./test-db";

const visitorId = "11111111-1111-4111-8111-111111111111";
const rows = parseSeed(properties);
let db: Db;

beforeAll(async () => {
  db = await createTestDb();
});
afterEach(() => vi.unstubAllEnvs());

it("seeding twice keeps 30 listings, brings back changed values and leaves visitor data alone", async () => {
  await seedListings(db, rows);
  await db.insert(visitorSettings).values({ visitorId, changes: { k: 0.5 } });
  await db.insert(listingOverrides).values({ visitorId, listingId: "P001", changes: { price: 100_000 } });
  await db.insert(shortlistItems).values({ visitorId, listingId: "P002" });
  const readVisitor = () =>
    Promise.all([db.select().from(visitorSettings), db.select().from(listingOverrides), db.select().from(shortlistItems)]);
  const before = await readVisitor();
  await db.update(listings).set({ city: "Wrong", listPrice: null }).where(eq(listings.id, "P001"));

  await seedListings(db, rows);

  expect(await db.select().from(listings).orderBy(asc(listings.id))).toEqual(rows);
  expect(rows).toHaveLength(30);
  expect(await readVisitor()).toEqual(before);
});

it("explains a missing or broken DATABASE_URL without showing it", () => {
  vi.stubEnv("DATABASE_URL", "");
  expect(() => getDb()).toThrow("DATABASE_URL is not set");
  const broken = [
    "maya:secret", "postgresql://maya:secret@", "postgresql://maya:secret@host/", "mysql://maya:secret@host/db",
    "psql 'postgresql://maya:secret@host/db'",
  ];
  for (const url of broken) {
    vi.stubEnv("DATABASE_URL", url);
    expect(() => getDb()).toThrow(DatabaseUrlError);
    expect(() => getDb()).toThrow(/^DATABASE_URL is not a valid Postgres connection string\.$/);
  }
});

it("scripts print the real reason with every part of the connection string hidden", () => {
  const url = "postgresql://maya:se%40cret@db.example.com/main";
  const cause = new Error(`no route to db.example.com for maya with se@cret (${url})`);
  const text = safeMessage(new Error("Failed query: insert ...", { cause }), url);
  expect(text).toContain("no route to");
  expect(safeMessage(cause, "postgresql://maya:%zz@db.example.com/main")).toContain("no route to");
  for (const secret of ["maya", "se@cret", "se%40cret", "db.example.com"]) expect(text).not.toContain(secret);
});
