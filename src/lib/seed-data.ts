import { z } from "zod";
import type { Listing } from "./deal/types";

const seedRow = z.object({
  id: z.string(), address: z.string(), city: z.string(), state: z.string(), zip: z.string(),
  property_type: z.string(), beds: z.number(), baths: z.number(), sqft: z.number(),
  year_built: z.number(), lot_sqft: z.number(),
  list_price: z.number().nullable(), arv_estimate: z.number().nullable(),
  repair_estimate: z.number().nullable(), rent_estimate_monthly: z.number().nullable(),
  days_listed: z.number(), status: z.enum(["Active", "New", "Pending"]), source: z.string(),
});

/** Turns data/properties.json into the shape the app uses. */
export function parseSeed(rows: unknown): Listing[] {
  return z.array(seedRow).parse(rows).map((r) => ({
    id: r.id, address: r.address, city: r.city, state: r.state, zip: r.zip,
    propertyType: r.property_type, beds: r.beds, baths: r.baths, sqft: r.sqft,
    yearBuilt: r.year_built, lotSqft: r.lot_sqft,
    listPrice: r.list_price, resaleValue: r.arv_estimate, repairs: r.repair_estimate,
    monthlyRent: r.rent_estimate_monthly,
    daysListed: r.days_listed, status: r.status, source: r.source,
  }));
}
