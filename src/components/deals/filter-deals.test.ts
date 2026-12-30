import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { evaluateListing, rankDeals, type HouseChanges, type Listing, type SettingsChanges } from "@/lib/deal";
import { parseSeed } from "@/lib/seed-data";
import { countFilters, filterOptions, groupDeals, readFilters, writeFilters, type Filters } from "./filter-deals";

const listings = parseSeed(properties);
const ANY: Filters = { city: null, minPrice: null, maxPrice: null, minBeds: null, propertyType: null };

function ranked(
  { settings = {}, houses = {}, edit = (l) => l }: {
    settings?: SettingsChanges; houses?: Record<string, HouseChanges>; edit?: (l: Listing) => Listing;
  } = {},
) {
  return rankDeals(listings.map((l) => evaluateListing(edit(l), settings, houses[l.id])));
}
const ids = (deals: { listing: Listing }[]) => deals.map((d) => d.listing.id);
const editOne = (id: string, change: Partial<Listing>) => (l: Listing) => (l.id === id ? { ...l, ...change } : l);

describe("groupDeals", () => {
  it("puts every house in exactly one group", () => {
    const g = groupDeals(ranked(), ANY);
    const all = ids([...g.top, ...g.meets, ...g.below, ...g.unscored]);
    expect(all).toHaveLength(30);
    expect(new Set(all).size).toBe(30);
    expect(g.total).toBe(30);
  });

  it("pins the best three and leaves them out of the list", () => {
    const g = groupDeals(ranked(), ANY);
    expect(ids(g.top)).toEqual(["P021", "P023", "P004"]);
    expect(ids(g.meets)[0]).toBe("P029");
    expect(g.skipsPending).toBe(false);
  });

  it("puts P026 below the line even though its house score is over 50", () => {
    const g = groupDeals(ranked(), ANY);
    expect(g.below[0].listing.id).toBe("P026");
    expect(g.below[0].result.houseScore).toBeGreaterThan(50);
    expect(ids(g.meets)).not.toContain("P026");
  });

  it("splits by target and keeps rank order on each side, whatever k is", () => {
    for (const k of [0, 0.3, 1]) {
      const g = groupDeals(ranked({ settings: { k } }), ANY);
      expect(g.meets.every((d) => d.result.meetsATarget)).toBe(true);
      expect(g.below.some((d) => d.result.meetsATarget)).toBe(false);
      for (const side of [g.meets, g.below]) {
        const ranks = side.map((d) => d.rank as number);
        expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
      }
    }
  });

  it("never pins a pending house, and says when that skips a rank", () => {
    const g = groupDeals(ranked({ edit: editOne("P023", { status: "Pending" }) }), ANY);
    expect(ids(g.top)).toEqual(["P021", "P004", "P029"]);
    expect(g.top.map((d) => d.rank)).toEqual([1, 3, 4]);
    expect(g.skipsPending).toBe(true);
    expect(ids(g.meets)[0]).toBe("P023");
  });

  it("puts a house with no data on either side last, unranked", () => {
    const edit = editOne("P021", { listPrice: null });
    const g = groupDeals(ranked({ edit }), ANY);
    expect(ids(g.unscored)).toEqual(["P021"]);
    expect(g.unscored[0].rank).toBeNull();
    expect(ids(g.top)).not.toContain("P021");
  });

  it("says when no available house meets a target, even if a pending one does", () => {
    const hard = { flipTarget: 1, rentalTarget: 0.5 };
    expect(groupDeals(ranked({ settings: hard }), ANY).availableMeets).toBe(false);
    const g = groupDeals(ranked(), { ...ANY, city: "Houston, TX", maxPrice: 100_000 });
    expect(ids(g.meets)).toEqual(["P022"]);
    expect(g.top).toEqual([]);
    expect(g.availableMeets).toBe(false);
  });
});

describe("filters", () => {
  it("keeps overall ranks and pins the best three matches", () => {
    const g = groupDeals(ranked(), { ...ANY, propertyType: "Duplex" });
    expect(ids(g.top)).toEqual(["P029", "P024", "P017"]);
    expect(g.top.map((d) => d.rank)).toEqual([4, 6, 7]);
    expect(ids(g.below)).toEqual(["P026", "P014"]);
    expect(g.total).toBe(5);
  });

  it("combines filters, with both price ends included", () => {
    const g = groupDeals(ranked(), { ...ANY, city: "Dallas, TX", minPrice: 147_000, maxPrice: 189_000, minBeds: 4 });
    expect(ids(g.top)).toEqual(["P021", "P004"]);
  });

  it("uses the price she changed, not the listed one", () => {
    const deals = ranked({ houses: { P021: { price: 95_500 } } });
    expect(ids(groupDeals(deals, { ...ANY, city: "Dallas, TX", maxPrice: 100_000 }).top)).toContain("P021");
  });

  it("leaves out a house with no price only while a price filter is on", () => {
    const deals = ranked({ edit: editOne("P021", { listPrice: null }) });
    expect(groupDeals(deals, ANY).unscored).toHaveLength(1);
    expect(groupDeals(deals, { ...ANY, minPrice: 0 }).unscored).toHaveLength(0);
  });

  it("handles no matches", () => {
    const g = groupDeals(ranked(), { ...ANY, minBeds: 9 });
    expect(g).toMatchObject({ total: 0, top: [], meets: [], below: [], unscored: [], availableMeets: false, skipsPending: false });
  });

  it("takes its choices from the houses and keeps the chosen one", () => {
    const options = filterOptions(ranked(), { ...ANY, city: "Gone, TX", maxPrice: 60_000 });
    expect(options.cities).toContain("Kansas City, MO");
    expect(options.cities).toContain("Gone, TX");
    expect(options.beds).toEqual([2, 3, 4, 5]);
    expect(options.propertyTypes).toEqual(["Duplex", "Single Family", "Townhouse"]);
    expect(options.prices).toEqual([60_000, 100_000, 150_000, 200_000, 250_000, 300_000, 350_000, 400_000]);
  });

  it("survives a trip through the address bar", () => {
    const filters: Filters = { city: "Kansas City, MO", minPrice: 100_000, maxPrice: 200_000, minBeds: 2, propertyType: "Single Family" };
    expect(readFilters(new URLSearchParams(writeFilters(filters)))).toEqual(filters);
    expect(countFilters(filters)).toBe(5);
    expect(writeFilters(ANY)).toBe("");
  });

  it("ignores nonsense numbers in the address", () => {
    expect(readFilters(new URLSearchParams("min=abc&max=-5&beds=&city="))).toEqual(ANY);
  });
});
