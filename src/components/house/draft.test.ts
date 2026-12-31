import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { evaluateListing, rankDeals, recommend } from "@/lib/deal";
import { parseSeed } from "@/lib/seed-data";
import { analysisHref, previewDraft, resetDraft, updateDraft } from "./draft";

const listings = parseSeed(properties);
const listing = listings.find((item) => item.address.includes("754 Mesquite")) ?? listings[0];
const settings = { buyingRate: 0.031 };
const saved = { price: 130_000, buyingRate: 0.04, insurance: 1500 };
const deals = rankDeals(listings.map((item) => evaluateListing(item, settings, item === listing ? saved : {})));
const applied = deals.find((deal) => deal.listing.id === listing.id)!;

describe("property draft", () => {
  it("recalculates a private preview and discards without mutating the ranking", () => {
    const original = structuredClone(deals);
    const first = updateDraft(applied, {}, "price", 90_000);
    const next = updateDraft(applied, first, "repairs", 0);
    const preview = previewDraft(applied, deals, settings, next);
    expect(preview.valid).toBe(true);
    expect(preview.changes).toEqual({ ...saved, price: 90_000, repairs: 0 });
    expect(preview.deal.result).toEqual(evaluateListing(listing, settings, preview.changes).result);
    expect(preview.deal.result.flip?.return).not.toBe(applied.result.flip?.return);
    expect(preview.deal.listing.listPrice).toBe(listing.listPrice);
    expect(previewDraft(applied, deals, settings, {}).deal).toBe(applied);
    expect(deals).toEqual(original);
  });

  it("resets one override independently and removes edits that return to the applied value", () => {
    const draft = updateDraft(applied, { repairs: 300 }, "buyingRate", null);
    const preview = previewDraft(applied, deals, settings, draft);
    expect(preview.changes).toEqual({ price: saved.price, insurance: saved.insurance, repairs: 300 });
    expect(preview.deal.resolved.inputs.buyingRate).toBe(settings.buyingRate);
    expect(updateDraft(applied, draft, "buyingRate", saved.buyingRate)).toEqual({ repairs: 300 });
  });

  it("restores listing, geographic and customized settings together", () => {
    const reset = previewDraft(applied, deals, settings, resetDraft(applied));
    expect(reset.changes).toEqual({});
    expect(reset.deal.resolved).toEqual(evaluateListing(listing, settings).resolved);
    expect(reset.deal.resolved.adjusted).toBe(false);
  });

  it.each([NaN, Infinity, 0, -100, 5_000_001])("rejects an invalid purchase price %s atomically", (price) => {
    const preview = previewDraft(applied, deals, settings, { price, repairs: 12_000 });
    expect(preview.valid).toBe(false);
    expect(preview.deal).toBe(applied);
  });
});

describe("cash-constrained analysis", () => {
  const maxCash = Math.round(applied.result.rental!.cashIn);

  it("carries only an active cash limit into full analysis", () => {
    expect(analysisHref("P001", null)).toBe("/house/P001");
    expect(analysisHref("P001", 150000)).toBe("/house/P001?cash=150000");
  });

  it("keeps the affordable side at the exact limit and ranks against the constrained list", () => {
    const { deal } = previewDraft(applied, deals, settings, {}, maxCash);
    const expected = rankDeals(deals, { strategy: "both", maxCash }).find((item) => item.listing.id === listing.id);
    expect(deal).toEqual(expected);
    expect(deal.overCash).toEqual(["flip"]);
    expect(deal.score).toBe(applied.result.rental!.score);
    expect(deal.qualified).toBe(applied.result.rental!.qualified);
    expect(recommend(deal).label).toBe(deal.qualified ? "Rental" : "Below minimum");
    expect(previewDraft(applied, deals, settings, { price: -1 }, maxCash).deal).toEqual(deal);
  });

  it("keeps both blocked options editable without awarding a rank or recommendation", () => {
    const { deal } = previewDraft(applied, deals, settings, { price: saved.price + 1000 }, maxCash);
    expect(deal).toMatchObject({ side: null, rank: null, score: null, qualified: false, overCash: ["flip", "rental"] });
    expect(recommend(deal).label).toBe("Over cash limit");
    expect(deal.resolved.inputs.price).toBe(saved.price + 1000);
    expect(previewDraft(applied, deals, settings, { price: 90000 }, maxCash).deal.overCash).toEqual([]);
    expect(applied.overCash).toEqual([]);
  });
});
