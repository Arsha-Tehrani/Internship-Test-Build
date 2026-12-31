import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { parseSeed } from "../seed-data";
import { evaluateListing, rankDeals } from "./rank";
import { recommend } from "./recommend";
import type { SettingsChanges } from "./types";

const listings = parseSeed(properties);
function sample(settings: SettingsChanges = {}) {
  const [deal] = rankDeals([evaluateListing(listings[0], settings, {
    price: 150000, repairs: 0, resaleValue: 300000, sellingRate: 0.075,
    monthlyRent: 2312.5, vacancyRate: 0, managementRate: 0, maintenanceRate: 0,
    taxRate: 0, insurance: 0,
  })]);
  return deal;
}

describe("strategy recommendation", () => {
  it("uses net proceeds and annual net profit", () => {
    const deal = sample();
    expect(deal.result.flip?.sellingCosts).toBe(22500);
    expect(deal.result.rental?.profit).toBe(27750);
    const rec = recommend(deal);
    expect(rec.realizableEquity).toBe(277500);
    expect(rec.holdReturn).toBeCloseTo(0.13, 14);
    expect(rec.alternativeReturn).toBe(0.1);
    expect(rec.difference).toBeCloseTo(0.03, 14);
    expect(rec.label).toBe("Rental");
  });

  it.each([
    [0.03, "Rental"], [0.020000001, "Rental"], [0.02, "Both competitive"],
    [0, "Both competitive"], [-0.02, "Both competitive"], [-0.020000001, "Flip"], [-0.03, "Flip"],
  ] as const)("handles appreciation %s at both tolerance boundaries", (appreciation, label) => {
    expect(recommend(sample({ appreciation })).label).toBe(label);
  });

  it("uses operating profit after expenses even when gross rent is high", () => {
    const [deal] = rankDeals([evaluateListing(listings[0], {}, {
      resaleValue: 300000, sellingRate: 0.075, monthlyRent: 3000, insurance: 6000,
    })]);
    const rec = recommend(deal);
    expect(deal.result.rental!.profit).toBeLessThan(36000);
    expect(rec.holdReturn).toBeCloseTo(deal.result.rental!.profit / 277500 + 0.03, 14);
  });

  it("respects a custom alternative and tolerance", () => {
    expect(recommend(sample({ alternativeReturn: 0.14, tolerance: 0.005 })).label).toBe("Flip");
    expect(recommend(sample({ alternativeReturn: 0.14, tolerance: 0.01 })).label).toBe("Both competitive");
  });

  it.each([
    [true, false, "Flip"], [false, true, "Rental"], [false, false, "Below minimum"],
  ] as const)("checks flip %s and rental %s first", (flip, rental, label) => {
    const deal = sample();
    deal.result.flip!.qualified = flip;
    deal.result.rental!.qualified = rental;
    expect(recommend(deal).label).toBe(label);
  });

  it("excludes strategies over the cash limit", () => {
    const deal = sample();
    expect(recommend({ ...deal, overCash: ["rental"] }).label).toBe("Flip");
    expect(recommend({ ...deal, overCash: ["flip"] }).label).toBe("Rental");
    expect(recommend({ ...deal, overCash: ["flip", "rental"] }).label).toBe("Over cash limit");
  });

  it("distinguishes missing data from failure to qualify", () => {
    const deal = sample();
    deal.result.rental = null;
    expect(recommend(deal).label).toBe("Flip");
    deal.result.flip!.qualified = false;
    expect(recommend(deal).label).toBe("Needs data");
  });

  it.each([300000, 300001, Infinity, NaN])("rejects invalid equity with selling costs %s", (cost) => {
    const deal = sample();
    deal.result.flip!.sellingCosts = cost;
    expect(recommend(deal)).toMatchObject({
      label: "Comparison unavailable", realizableEquity: null, holdReturn: null, difference: null,
    });
  });

  it("leaves profits, scores, qualification and rank unchanged", () => {
    const results = (settings: SettingsChanges) => rankDeals(listings.map((listing) => evaluateListing(listing, settings)))
      .map(({ listing, result, rank, score, qualified }) => ({ id: listing.id, result, rank, score, qualified }));
    expect(results({ appreciation: -0.05, alternativeReturn: 0.18, tolerance: 0.04 })).toEqual(results({}));
  });
});
