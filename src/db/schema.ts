import { doublePrecision, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { HouseChanges, ListingStatus, SettingsChanges } from "@/lib/deal";

export const listings = pgTable("listings", {
  id: text("id").primaryKey(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  zip: text("zip").notNull(),
  propertyType: text("property_type").notNull(),
  beds: integer("beds").notNull(),
  baths: doublePrecision("baths").notNull(),
  sqft: integer("sqft").notNull(),
  yearBuilt: integer("year_built").notNull(),
  lotSqft: integer("lot_sqft").notNull(),
  // The four estimates can be missing. The app shows "Needs data" then.
  listPrice: doublePrecision("list_price"),
  resaleValue: doublePrecision("arv_estimate"),
  repairs: doublePrecision("repair_estimate"),
  monthlyRent: doublePrecision("rent_estimate_monthly"),
  daysListed: integer("days_listed").notNull(),
  status: text("status").$type<ListingStatus>().notNull(),
  source: text("source").notNull(),
});

/** Only the values a visitor changed. A missing key means "use our default". */
export const visitorSettings = pgTable("visitor_settings", {
  visitorId: uuid("visitor_id").primaryKey(),
  changes: jsonb("changes").$type<SettingsChanges>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Only the values a visitor changed on one house. */
export const listingOverrides = pgTable(
  "listing_overrides",
  {
    visitorId: uuid("visitor_id").notNull(),
    listingId: text("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
    changes: jsonb("changes").$type<HouseChanges>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.visitorId, table.listingId] })],
);

export const shortlistItems = pgTable(
  "shortlist_items",
  {
    visitorId: uuid("visitor_id").notNull(),
    listingId: text("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.visitorId, table.listingId] })],
);
