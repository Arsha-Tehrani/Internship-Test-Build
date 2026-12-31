import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { evaluateListing, type HouseChanges, type Listing, type SettingsChanges } from "@/lib/deal";
import { parseSeed } from "@/lib/seed-data";
import { countFilters, filterOptions, groupDeals, nearMissIn, NO_FILTERS, readCash, readState, writeState, type ListState } from "./filter-deals";

const listings = parseSeed(properties);
const ANY: ListState = { ...NO_FILTERS, strategy: "both", sort: null };

function ranked(
  { settings = {}, houses = {}, edit = (l) => l }: {
    settings?: SettingsChanges; houses?: Record<string, HouseChanges>; edit?: (l: Listing) => Listing;
  } = {},
) {
  return listings.map((l) => evaluateListing(edit(l), settings, houses[l.id]));
}
const ids = (deals: { listing: Listing }[]) => deals.map((d) => d.listing.id);
const editOne = (id: string, change: Partial<Listing>) => (l: Listing) => (l.id === id ? { ...l, ...change } : l);

describe("groupDeals", () => {
  it("puts every house in exactly one group", () => {
    const g = groupDeals(ranked(), ANY);
    const all = ids([...g.picks, ...g.closest, ...g.qualified, ...g.below, ...g.pending, ...g.unscored]);
    expect(all).toHaveLength(30);
    expect(new Set(all).size).toBe(30);
    expect(g.total).toBe(30);
  });

  it("pins the best three and leaves them out of the list", () => {
    const g = groupDeals(ranked(), ANY);
    expect(ids(g.picks)).toEqual(["P023", "P021", "P004"]);
    expect(ids(g.qualified)[0]).toBe("P011");
  });

  it("puts P026 below the line even though its house score is over 50", () => {
    const g = groupDeals(ranked({ settings: { k: 1 } }), ANY);
    expect(g.below[0].listing.id).toBe("P026");
    expect(g.below[0].result.houseScore).toBeGreaterThan(50);
    expect(ids(g.qualified)).not.toContain("P026");
  });

  it("splits by minimum and keeps rank order on each side, whatever k is", () => {
    for (const k of [0, 0.3, 1]) {
      const g = groupDeals(ranked({ settings: { k } }), ANY);
      expect(g.qualified.every((d) => d.qualified)).toBe(true);
      expect(g.below.some((d) => d.qualified)).toBe(false);
      for (const side of [g.qualified, g.below]) {
        const ranks = side.map((d) => d.rank as number);
        expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
      }
    }
  });

  it("excludes pending houses from ranks even when their score is high", () => {
    const g = groupDeals(ranked({ edit: editOne("P023", { status: "Pending" }) }), ANY);
    expect(ids(g.picks)).not.toContain("P023");
    expect(g.picks.map((d) => d.rank)).toEqual([1, 2, 3]);
    expect(ids(g.pending)).toContain("P023");
    expect(g.pending.every((d) => d.rank === null)).toBe(true);
  });

  it("counts a pending house with missing data exactly once", () => {
    const g = groupDeals(ranked({ edit: editOne("P023", { status: "Pending", listPrice: null }) }), ANY);
    expect(ids(g.pending)).toContain("P023");
    expect(ids(g.unscored)).not.toContain("P023");
    expect(g.counts.available + g.pending.length).toBe(g.total);
  });

  it("puts a house with no data on either side last, unranked", () => {
    const edit = editOne("P021", { listPrice: null });
    const g = groupDeals(ranked({ edit }), ANY);
    expect(ids(g.unscored)).toEqual(["P021"]);
    expect(g.unscored[0].rank).toBeNull();
    expect(ids(g.picks)).not.toContain("P021");
  });

  it("fills up with the closest houses when fewer than three qualify, and never calls them picks", () => {
    const none = groupDeals(ranked({ settings: { flipTarget: 1, rentalTarget: 0.5 } }), ANY);
    expect(none.picks).toEqual([]);
    expect(none.closest).toHaveLength(3);
    expect(none.counts.qualified).toBe(0);

    const some = groupDeals(ranked({ settings: { flipTarget: 0.45, rentalTarget: 0.5 } }), ANY);
    expect(some.picks.length + some.closest.length).toBe(3);
    expect(some.picks.length).toBeGreaterThan(0);
    expect(some.picks.length).toBeLessThan(3);
    expect(some.picks.every((d) => d.qualified)).toBe(true);
    expect(some.closest.some((d) => d.qualified)).toBe(false);
  });

  it("does not count a pending house as one that qualifies", () => {
    const g = groupDeals(ranked(), { ...ANY, city: "Houston, TX", maxPrice: 100_000 });
    expect(ids(g.pending)).toEqual(["P022"]);
    expect(g.picks).toEqual([]);
    expect(g.counts).toMatchObject({ qualified: 0, available: 0 });
  });

  it("counts 12 available houses that qualify, and 5 pending", () => {
    const g = groupDeals(ranked(), ANY);
    expect(g.counts.qualified).toBe(12);
    expect(g.pending.filter((d) => d.qualified)).toHaveLength(5);
  });
});

describe("strategy", () => {
  it("ranks each option on its own", () => {
    expect(ids(groupDeals(ranked(), { ...ANY, strategy: "flip" }).picks)).toEqual(["P023", "P021", "P004"]);
    expect(ids(groupDeals(ranked(), { ...ANY, strategy: "rental" }).picks)).toEqual(["P021", "P004", "P023"]);
  });

  it("only counts the chosen option as qualifying", () => {
    const g = groupDeals(ranked(), { ...ANY, strategy: "rental" });
    for (const deal of [...g.picks, ...g.qualified]) expect(deal.result.rental?.qualified).toBe(true);
    for (const deal of g.below) expect(deal.result.rental?.qualified).toBe(false);
  });
});

describe("cash available", () => {
  const cashOf = (deals: ReturnType<typeof ranked>, id: string) => deals.find((d) => d.listing.id === id)!.result;

  it("keeps a house when only one option fits, and ranks it on that option", () => {
    const deals = ranked();
    const { flip, rental } = cashOf(deals, "P021");
    const [low, high] = [flip!, rental!].sort((a, b) => a.cashIn - b.cashIn);
    const maxCash = Math.ceil(low.cashIn);
    expect(maxCash).toBeLessThan(high.cashIn);
    const g = groupDeals(deals, { ...ANY, maxCash });
    const house = [...g.picks, ...g.closest, ...g.qualified, ...g.below].find((d) => d.listing.id === "P021")!;
    expect(house.overCash).toHaveLength(1);
    expect(house.side).not.toBe(house.overCash[0]);
    const single = groupDeals(deals.filter((d) => d.listing.id === "P021"), { ...ANY, maxCash, strategy: house.side! });
    expect([...single.picks, ...single.closest][0].overCash).toEqual(house.overCash);
  });

  it("includes the exact cash requirement and excludes a dollar less", () => {
    const one = ranked().filter((d) => d.listing.id === "P021");
    for (const strategy of ["flip", "rental"] as const) {
      const maxCash = Math.round(one[0].result[strategy]!.cashIn);
      expect(groupDeals(one, { ...ANY, strategy, maxCash }).total).toBe(1);
      expect(groupDeals(one, { ...ANY, strategy, maxCash: maxCash - 1 }).total).toBe(0);
    }
  });

  it("drops a house when neither option fits", () => {
    const g = groupDeals(ranked(), { ...ANY, maxCash: 1_000 });
    expect(g.total).toBe(0);
  });

  it("does nothing when there is no limit", () => {
    expect(groupDeals(ranked(), ANY).total).toBe(30);
  });

  it("reads amounts the way people type them", () => {
    expect(readCash("$170,000")).toBe(170_000);
    expect(readCash("170k")).toBe(170_000);
    expect(readCash(" 162.5K ")).toBe(162_500);
    for (const bad of ["", "abc", "-5", "0", "1e9", "1.2.3"]) expect(readCash(bad)).toBeNull();
  });
});

describe("sorting", () => {
  it("sorts inside each group and never moves a house across the line", () => {
    const g = groupDeals(ranked(), { ...ANY, sort: "price" });
    expect(ids(g.picks)).toEqual(["P023", "P021", "P004"]);
    for (const group of [g.qualified, g.below]) {
      const prices = group.map((d) => d.resolved.inputs.price!);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }
    expect(g.qualified.every((d) => d.qualified)).toBe(true);
  });

  it("refuses to compare a flip profit with a yearly rental profit", () => {
    expect(readState(new URLSearchParams("sort=profit")).sort).toBeNull();
    expect(readState(new URLSearchParams("sort=profit&strategy=flip")).sort).toBe("profit");
  });
});

describe("near misses", () => {
  it("only looks at the option on screen", () => {
    const g = groupDeals(ranked(), { ...ANY, strategy: "flip" });
    for (const deal of g.below) {
      const miss = nearMissIn(deal, "flip");
      if (miss) expect(miss.side).toBe("flip");
    }
  });

  it("says nothing about a house that already qualifies", () => {
    expect(nearMissIn(groupDeals(ranked(), ANY).picks[0], "both")).toBeNull();
  });
});

describe("filters", () => {
  it("keeps overall ranks and pins the best three matches", () => {
    const g = groupDeals(ranked(), { ...ANY, propertyType: "Duplex" });
    expect(ids(g.picks)).toEqual(["P029", "P017", "P024"]);
    expect(g.picks.map((d) => d.rank)).toEqual([5, 6, 7]);
    expect(ids(g.below)).toEqual(["P026", "P014"]);
    expect(g.total).toBe(5);
  });

  it("combines filters, with both price ends included", () => {
    const g = groupDeals(ranked(), { ...ANY, city: "Dallas, TX", minPrice: 147_000, maxPrice: 189_000, minBeds: 4 });
    expect(ids(g.picks)).toEqual(["P021", "P004"]);
  });

  it("uses the price she changed, not the listed one", () => {
    const deals = ranked({ houses: { P021: { price: 95_500 } } });
    expect(ids(groupDeals(deals, { ...ANY, city: "Dallas, TX", maxPrice: 100_000 }).picks)).toContain("P021");
  });

  it("leaves out a house with no price only while a price filter is on", () => {
    const deals = ranked({ edit: editOne("P021", { listPrice: null }) });
    expect(groupDeals(deals, ANY).unscored).toHaveLength(1);
    expect(groupDeals(deals, { ...ANY, minPrice: 0 }).unscored).toHaveLength(0);
  });

  it("handles no matches", () => {
    const g = groupDeals(ranked(), { ...ANY, minBeds: 9 });
    expect(g).toMatchObject({ total: 0, picks: [], closest: [], qualified: [], below: [], unscored: [], pending: [] });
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
    const state: ListState = { city: "Kansas City, MO", minPrice: 100_000, maxPrice: 200_000, minBeds: 2, propertyType: "Single Family", maxCash: 170_000, strategy: "flip", sort: "return" };
    expect(readState(new URLSearchParams(writeState(state)))).toEqual(state);
    expect(countFilters(state)).toBe(6);
    expect(writeState(ANY)).toBe("");
  });

  it("ignores nonsense numbers in the address", () => {
    expect(readState(new URLSearchParams("min=abc&max=-5&beds=&city=&cash=lots&strategy=win&sort=luck"))).toEqual(ANY);
  });
});
