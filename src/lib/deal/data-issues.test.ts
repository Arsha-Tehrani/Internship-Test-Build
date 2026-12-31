import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { parseSeed } from "../seed-data";
import { evaluateListing, rankDeals, recommend, topDeals, type HouseChanges, type Listing } from ".";
import { stateFor } from "./geography";
import { isZip, stateOfZip } from "./zip";

const listings = parseSeed(properties);
/** The best house of all, so it would be a top pick if nothing stopped it. */
const best = listings.find((l) => l.id === "P023")!;
const titles = (change: Partial<Listing>, house: HouseChanges = {}) =>
  evaluateListing({ ...best, ...change }, {}, house).dataIssues.map((issue) => issue.title);

const BAD: [string, Partial<Listing>][] = [
  ["Asking price is missing", { listPrice: null }],
  ["Asking price can't be right", { listPrice: -200_000 }],
  ["Asking price can't be right", { listPrice: 0 }],
  ["Asking price can't be right", { listPrice: 134 }],
  ["Resale value is missing", { resaleValue: null }],
  ["Resale value can't be right", { resaleValue: 256_000_000 }],
  ["Repair cost is missing", { repairs: null }],
  ["Repair cost can't be right", { repairs: -1 }],
  ["Rent is missing", { monthlyRent: null }],
  ["Rent is missing", { monthlyRent: NaN }],
  ["Rent is missing", { monthlyRent: 0 }],
  ["Rent can't be right", { monthlyRent: -900 }],
  ["State is missing", { state: "" }],
  ["State isn't recognized", { state: "ZZ" }],
  ["State and ZIP code don't match", { state: "NE" }],
  ["State and ZIP code don't match", { zip: "76114" }],
  ["ZIP code is missing", { zip: "" }],
  ["ZIP code can't be right", { zip: "3031" }],
  ["Address is missing", { address: " " }],
  ["City is missing", { city: "" }],
  ["Square feet can't be right", { sqft: 0 }],
  ["Bedroom count can't be right", { beds: -1 }],
  ["Bath count can't be right", { baths: 0 }],
  ["Year built can't be right", { yearBuilt: 19 }],
  ["Year built can't be right", { yearBuilt: 2994 }],
  ["Days listed can't be right", { daysListed: -3 }],
];

describe("missing and impossible data", () => {
  it("finds nothing wrong with the 30 supplied houses", () => {
    for (const listing of listings) expect(evaluateListing(listing).dataIssues, listing.id).toEqual([]);
  });

  it.each(BAD)("%s: %o keeps the best house out of the picks, in every view", (title, change) => {
    expect(titles(change)).toEqual([title]);
    const deals = listings.map((l) => evaluateListing(l.id === best.id ? { ...l, ...change } : l));
    for (const strategy of ["both", "flip", "rental"] as const) {
      const ranked = rankDeals(deals, { strategy, maxCash: null });
      const found = ranked.find((deal) => deal.listing.id === best.id)!;
      expect(found).toMatchObject({ rank: null, score: null, qualified: false, result: { label: "needs-data", houseScore: null, meetsATarget: false } });
      expect(topDeals(ranked).map((deal) => deal.listing.id)).not.toContain(best.id);
      // The others move up, with no gap in the numbers.
      const ranks = ranked.flatMap((deal) => deal.rank ?? []);
      expect(ranks).toEqual(ranks.map((_, i) => i + 1));
      expect(recommend(found)).toMatchObject({ label: "Verify data" });
      expect(recommend(found).reason).toContain(title);
    }
  });

  it("lists every problem, not only the first", () => {
    expect(titles({ listPrice: null, monthlyRent: -5, zip: "1" })).toEqual(["Asking price is missing", "Rent can't be right", "ZIP code can't be right"]);
  });

  it("accepts unusual values that can be true", () => {
    expect(titles({ repairs: 0, beds: 0, daysListed: 0, zip: "30309-1234", state: "georgia" })).toEqual([]);
    // Too good to be true is a warning. It stays ranked.
    expect(evaluateListing(best).flags.length).toBeGreaterThan(0);
  });

  it("clears once she enters the value, and comes back when she resets it", () => {
    expect(titles({ monthlyRent: null }, { monthlyRent: 1960 })).toEqual([]);
    expect(titles({ monthlyRent: null }, { monthlyRent: 0 })).toEqual([]);
    expect(titles({ monthlyRent: null }, {})).toEqual(["Rent is missing"]);
    const fixed = evaluateListing({ ...best, monthlyRent: null }, {}, { monthlyRent: best.monthlyRent! });
    expect(fixed.result).toEqual(evaluateListing(best).result);
  });

  it("needs both local costs before it stops asking about the location", () => {
    expect(titles({ state: "ZZ" }, { taxRate: 0.01 })).toEqual(["State isn't recognized"]);
    expect(titles({ state: "ZZ" }, { taxRate: 0.01, insurance: 2000 })).toEqual([]);
  });
});

describe("the state in an address", () => {
  it.each([
    ["6302 Maple Ct 76114", null], ["6302 Maple Ct, 76114", null], ["100 Peachtree St NE 30309", null], ["100 Peachtree St, NE", null],
    ["100 Peachtree St, Atlanta, GA 30309", "GA"], ["12 Elm St, Hartford, CT 06103", "CT"], ["9 Oak Ave, Omaha, NE", "NE"],
  ])("%s is %s", (address, state) => expect(stateFor({ ...best, state: "", city: "Somewhere", address })).toBe(state));
});

it("knows which state a ZIP code is in", () => {
  const known = { "10001": "NY", "06103": "CT", "20001": "DC", "20101": "VA", "33101": "FL", "39901": "GA", "60601": "IL", "73301": "TX", "79901": "TX",
    "83001": "WY", "83201": "ID", "90001": "CA", "96813": "HI", "99501": "AK", "02139-4307": "MA", "00901": null, "3031": null, "": null };
  for (const [zip, state] of Object.entries(known)) expect(stateOfZip(zip), zip).toBe(state);
  expect([isZip("30309"), isZip("30309-1234"), isZip("3030"), isZip("abcde")]).toEqual([true, true, false, false]);
  for (const listing of listings) expect(stateOfZip(listing.zip), listing.id).toBe(listing.state);
});
