import { describe, expect, it } from "vitest";
import expected from "../../../data/expected-results.json";
import properties from "../../../data/properties.json";
import { parseSeed } from "../seed-data";
import {
  calculateDeal, combineScores, evaluateListing, formatMoney, formatMoneyShort, formatPercent, formatScore,
  P_FLIP, P_RENTAL, rankDeals, resolveInputs, scoreReturn, SETTING_FIELDS, SETTING_KEYS, sliderRange, HOUSE_FIELDS, topDeals,
} from ".";
import type { DealInputs, HouseChanges, Listing, SettingsChanges } from ".";

const listings = parseSeed(properties);
const byId = (id: string) => listings.find((l) => l.id === id) as Listing;
const evaluateAll = (settings: SettingsChanges = {}) => rankDeals(listings.map((l) => evaluateListing(l, settings)));

/** Fails on NaN or Infinity anywhere in a result. */
function expectFinite(value: unknown, path = "result") {
  if (typeof value === "number") expect(Number.isFinite(value), `${path} = ${value}`).toBe(true);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) expectFinite(v, `${path}.${k}`);
}

const within = (actual: number | null | undefined, want: number | null, tolerance: number, what: string) => {
  if (want === null) return expect(actual, what).toBeNull();
  expect(actual, what).toBeTypeOf("number");
  expect(Math.abs((actual as number) - want), `${what}: got ${actual}, want ${want}`).toBeLessThanOrEqual(tolerance);
};

describe("answer key", () => {
  it("covers all 30 listings", () => {
    expect(listings).toHaveLength(30);
    expect(expected.listings.map((e) => e.id).sort()).toEqual(listings.map((l) => l.id).sort());
  });

  it.each(expected.listings)("$id matches", (want) => {
    const { result } = evaluateListing(byId(want.id));
    const money = 0.01, returns = 0.000001, scores = 0.001;
    within(result.flip?.cashIn, want.flipCashIn, money, "flipCashIn");
    within(result.flip?.profit, want.flipProfit, money, "flipProfit");
    within(result.flip?.return, want.flipReturn, returns, "flipReturn");
    within(result.flip?.score, want.flipScore, scores, "flipScore");
    within(result.flip?.marketScore, want.flipMarketScore, scores, "flipMarketScore");
    within(result.flip?.maxOffer, want.maxOfferFlip, money, "maxOfferFlip");
    within(result.rental?.cashIn, want.rentalCashIn, money, "rentalCashIn");
    within(result.rental?.profit, want.rentalProfit, money, "rentalProfit");
    within(result.rental?.return, want.rentalReturn, returns, "rentalReturn");
    within(result.rental?.score, want.rentalScore, scores, "rentalScore");
    within(result.rental?.marketScore, want.rentalMarketScore, scores, "rentalMarketScore");
    within(result.rental?.maxOffer, want.maxOfferRental, money, "maxOfferRental");
    within(result.rental?.breakEvenYears, want.breakEvenYears, scores, "breakEvenYears");
    within(result.yearsToEqualFlip, want.yearsToEqualFlip, scores, "yearsToEqualFlip");
    within(result.houseScore, want.houseScore, scores, "houseScore");
    expect(result.label).toBe(want.label);
    expect(result.meetsATarget).toBe(want.meetsATarget);
  });

  it("ranks in the same order", () => {
    const order = evaluateAll().filter((d) => d.listing.status !== "Pending").map((d) => d.listing.id);
    expect(order).toEqual(expected.rankingWithoutPending);
  });

  it("pins P021, P023, P004", () => {
    expect(topDeals(evaluateAll()).map((d) => d.listing.id)).toEqual(["P021", "P023", "P004"]);
  });
});

describe("scoring cases from SCORING.md", () => {
  const flip = scoreReturn(0.2, 0.1, P_FLIP);
  const rental = scoreReturn(0.09, 0.08, P_RENTAL);

  it("scores a 20% flip against a 10% target", () => expect(flip).toBeCloseTo(69.3, 1));
  it("scores a 9% rental against an 8% target", () => expect(rental).toBeCloseTo(65.8, 1));
  it("combines them with k = 0.3", () => expect(combineScores(flip, rental, 0.3)).toBeCloseTo(75.4, 1));
  it("combines them with k = 0", () => expect(combineScores(flip, rental, 0)).toBeCloseTo(69.3, 1));
  it("gives 50 when the return equals the target", () => {
    expect(scoreReturn(0.1, 0.1, P_FLIP)).toBe(50);
    expect(scoreReturn(0.08, 0.08, P_RENTAL)).toBe(50);
  });
  it("gives 0 for a return of zero or less", () => {
    for (const p of [P_FLIP, P_RENTAL]) for (const r of [0, -0.01, -2]) expect(scoreReturn(r, 0.1, p)).toBe(0);
  });
  it("gives the market scores", () => {
    expect(scoreReturn(0.2, SETTING_FIELDS.flipTypical.value, P_FLIP)).toBeCloseTo(86.7, 1);
    expect(scoreReturn(0.09, SETTING_FIELDS.rentalTypical.value, P_RENTAL)).toBeCloseTo(76.1, 1);
  });
  it("keeps P026 below the line even though its house score is over 50", () => {
    const { result } = evaluateListing(byId("P026"));
    expect(result.houseScore).toBeCloseTo(50.6, 1);
    expect(Math.max(result.flip!.score!, result.rental!.score!)).toBeCloseTo(43.8, 1);
    expect(result.meetsATarget).toBe(false);
  });
});

describe("rules that must always hold", () => {
  const targets = [0.01, 0.05, 0.08, 0.1, 0.15, 0.25, 0.5];

  it("never raises a score when a target goes up", () => {
    for (const listing of listings) {
      let last = { flip: Infinity, rental: Infinity, house: Infinity };
      for (const t of targets) {
        const { result } = evaluateListing(listing, { flipTarget: t, rentalTarget: t });
        const now = { flip: result.flip!.score!, rental: result.rental!.score!, house: result.houseScore! };
        for (const key of ["flip", "rental", "house"] as const) {
          expect(now[key], `${listing.id} ${key} at ${t}`).toBeLessThanOrEqual(last[key]);
        }
        last = now;
      }
    }
  });

  it("always lowers the score of a profitable deal when its target goes up", () => {
    expect(scoreReturn(0.2, 0.11, P_FLIP)).toBeLessThan(scoreReturn(0.2, 0.1, P_FLIP));
    expect(scoreReturn(0.09, 0.09, P_RENTAL)).toBeLessThan(scoreReturn(0.09, 0.08, P_RENTAL));
  });

  it("never lets a weaker backup pull the house score down", () => {
    for (const high of [0, 10, 50, 99, 100]) for (const low of [0, 5, 50, 100]) for (const k of [0, 0.3, 1]) {
      if (low > high) continue;
      const score = combineScores(high, low, k);
      expect(score).toBeGreaterThanOrEqual(high);
      expect(score).toBeLessThanOrEqual(100);
    }
  });

  it.each(listings)("paying the max offer on $id hits the target exactly", (listing) => {
    const { result } = evaluateListing(listing);
    if (result.flip!.maxOffer > 0) {
      const at = evaluateListing(listing, {}, { price: result.flip!.maxOffer }).result;
      expect(at.flip!.return).toBeCloseTo(0.1, 10);
      expect(at.flip!.score).toBeCloseTo(50, 6);
    }
    if (result.rental!.maxOffer > 0) {
      const at = evaluateListing(listing, {}, { price: result.rental!.maxOffer }).result;
      expect(at.rental!.return).toBeCloseTo(0.08, 10);
      expect(at.rental!.score).toBeCloseTo(50, 6);
    }
  });
});

describe("which value wins", () => {
  const listing = byId("P001");

  it("uses house, then Settings, then default, and falls back on reset", () => {
    const settings: SettingsChanges = { holdingMonths: 7 };
    const house: HouseChanges = { holdingMonths: 9 };
    expect(resolveInputs(listing, settings, house).details.holdingMonths)
      .toEqual({ value: 9, source: "house", original: 7, originalSource: "settings" });
    expect(resolveInputs(listing, settings, {}).details.holdingMonths).toMatchObject({ value: 7, source: "settings" });
    expect(resolveInputs(listing, {}, {}).details.holdingMonths).toMatchObject({ value: 5, source: "default" });
    expect(resolveInputs(listing, {}, house).details.holdingMonths)
      .toMatchObject({ value: 9, original: 5, originalSource: "default" });
  });

  it("falls back to the listing for the house estimates", () => {
    const changed = resolveInputs(listing, {}, { repairs: 0 });
    expect(changed.details.repairs).toEqual({ value: 0, source: "house", original: 25000, originalSource: "listing" });
    expect(changed.adjusted).toBe(true);
    expect(resolveInputs(listing, {}, {}).adjusted).toBe(false);
  });

  it("applies tax and insurance only to houses in that state", () => {
    const settings: SettingsChanges = { "taxRate.TX": 0.05, "insurance.TX": 1 };
    expect(resolveInputs(listing, settings, {}).inputs).toMatchObject({ taxRate: 0.05, insurance: 1 });
    expect(resolveInputs(byId("P002"), settings, {}).inputs).toMatchObject({ taxRate: 0.0079, insurance: 2301 });
  });
});

describe("bad and missing inputs", () => {
  const base = resolveInputs(byId("P001"), {}, {}).inputs;
  const keys = Object.keys(base) as (keyof DealInputs)[];

  it("never produces NaN or Infinity", () => {
    for (const key of keys) for (const bad of [0, -1, null, NaN, Infinity, -Infinity]) {
      expectFinite(calculateDeal({ ...base, [key]: bad }), `${key}=${bad}`);
    }
    const allZero = Object.fromEntries(keys.map((k) => [k, 0])) as DealInputs;
    expectFinite(calculateDeal(allZero));
  });

  it("only drops the side that needs the missing value", () => {
    const noRent = calculateDeal({ ...base, monthlyRent: null });
    expect(noRent.rental).toBeNull();
    expect(noRent.houseScore).toBeCloseTo(noRent.flip!.score!, 10);
    expect(noRent.label).toBe("flip");
    const noResale = calculateDeal({ ...base, resaleValue: null });
    expect(noResale.flip).toBeNull();
    expect(noResale.rental).not.toBeNull();
  });

  it("does not claim a house misses a target we could not check", () => {
    expect(calculateDeal({ ...base, monthlyRent: null, resaleValue: 100_000 }).label).toBe("needs-data");
  });

  it("has no return when no cash goes in", () => {
    const free = calculateDeal({ ...base, price: 0, repairs: 0, holdingMonths: 0 });
    expect(free.flip!.return).toBeNull();
    expect(free.rental!.return).toBeNull();
    expect(free.houseScore).toBeNull();
  });

  it("puts houses with neither side last and unranked", () => {
    const broken: Listing = { ...byId("P021"), id: "P000", listPrice: null };
    const ranked = rankDeals([broken, ...listings].map((l) => evaluateListing(l)));
    expect(ranked.at(-1)).toMatchObject({ rank: null, listing: { id: "P000" } });
    expect(topDeals(ranked).map((d) => d.listing.id)).toEqual(["P021", "P023", "P004"]);
  });

  it("shows Needs data, not a crash, for a state we have no figures for", () => {
    const { result } = evaluateListing({ ...byId("P001"), state: "ZZ" });
    expect(result).toMatchObject({ flip: null, rental: null, houseScore: null });
  });
});

describe("flags", () => {
  const ids = (l: Listing) => evaluateListing(l).flags.map((f) => f.id);

  it("finds the odd ones in the seed data", () => {
    expect(ids(byId("P021"))).toContain("stale-new");
    expect(ids(byId("P029"))).toEqual(expect.arrayContaining(["small-for-beds", "stale-new"]));
    expect(ids(byId("P014"))).toContain("duplex-one-bath");
    expect(ids(byId("P001"))).toEqual([]);
  });

  it("uses the exact limits", () => {
    const plain = byId("P001");
    expect(ids({ ...plain, status: "New", daysListed: 29 })).not.toContain("stale-new");
    expect(ids({ ...plain, status: "New", daysListed: 30 })).toContain("stale-new");
    expect(ids({ ...plain, beds: 2, sqft: 600 })).not.toContain("small-for-beds");
    expect(ids({ ...plain, beds: 2, sqft: 599 })).toContain("small-for-beds");
    expect(ids({ ...plain, beds: 0 })).not.toContain("small-for-beds");
  });

  it("flags returns over 40% and 11%", () => {
    for (const l of listings) {
      const { result, flags } = evaluateListing(l);
      expect(flags.some((f) => f.id === "flip-too-good")).toBe(result.flip!.return! > 0.4);
      expect(flags.some((f) => f.id === "rental-too-good")).toBe(result.rental!.return! > 0.11);
    }
  });
});

describe("defaults and display", () => {
  it("keeps every default inside its own limits", () => {
    for (const key of SETTING_KEYS) {
      const { value, min, max } = SETTING_FIELDS[key];
      expect(value, key).toBeGreaterThanOrEqual(min);
      expect(value, key).toBeLessThanOrEqual(max);
    }
  });

  it("keeps the current value inside the slider", () => {
    expect(sliderRange(HOUSE_FIELDS.repairs, 25_000, 25_000)).toEqual({ min: 0, max: 50_000 });
    expect(sliderRange(HOUSE_FIELDS.repairs, 25_000, 90_000).max).toBe(90_000);
    expect(sliderRange(HOUSE_FIELDS.repairs, 0, 0).max).toBeGreaterThan(0);
  });

  it("formats without surprises", () => {
    expect(formatScore(99.9)).toBe("99");
    expect(formatScore(75.4)).toBe("75");
    expect(formatScore(null)).toBe("–");
    expect(formatMoney(189000)).toBe("$189,000");
    expect(formatMoney(-0.2)).toBe("$0");
    expect(formatMoney(-1200)).toBe("−$1,200");
    expect(formatMoneyShort(110_400)).toBe("$110k");
    expect(formatMoneyShort(-12_300)).toBe("−$12k");
    expect(formatMoneyShort(999_700)).toBe("$1.0M");
    expect(formatPercent(0.12345)).toBe("12.3%");
    expect(formatPercent(NaN)).toBe("–");
  });
});
