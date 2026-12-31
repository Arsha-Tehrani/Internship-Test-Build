import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { evaluateListing, type HouseChanges, type Listing, type SettingsChanges } from "@/lib/deal";
import { parseSeed } from "@/lib/seed-data";
import {
  breakEven, flipLines, joinWords, marketScoreNote, missingValues, negotiationHint, offerNote, rentalLines, whyThisScore,
  yearsToEqualFlip,
} from "./explain";

const listings = parseSeed(properties);
const deal = (id: string, house: HouseChanges = {}, settings: SettingsChanges = {}, listing: Partial<Listing> = {}) =>
  evaluateListing({ ...listings.find((l) => l.id === id)!, ...listing }, settings, house);

describe("whyThisScore", () => {
  it("covers every label", () => {
    expect(whyThisScore(deal("P021"))).toBe(
      "It qualifies both ways: 49.3% as a flip (your minimum is 10%) and 12.0% a year as a rental (your minimum is 8%).",
    );
    expect(whyThisScore(deal("P011"))).toMatch(/^It qualifies as a flip but not as a rental: 35\.4% as a flip/);
    expect(whyThisScore(deal("P027"))).toMatch(/^It qualifies as a rental but not as a flip: 6\.7% as a flip/);
    expect(whyThisScore(deal("P002"))).toMatch(/^It is below your minimum both ways: 4\.7% as a flip/);
  });
  it("says when a side loses money", () => {
    expect(whyThisScore(deal("P010"))).toBe("It is below your minimum both ways: a loss as a flip and 2.9% a year as a rental (your minimum is 8%).");
  });
  it("explains a score over 50 that still misses both targets", () => {
    const nearMiss = deal("P026", {}, { k: 1 });
    expect(nearMiss.result.meetsATarget).toBe(false);
    expect(nearMiss.result.houseScore).toBeGreaterThan(50);
    expect(whyThisScore(nearMiss)).toMatch(/The house score is still 58 because both come close\.$/);
    expect(whyThisScore(deal("P002"))).not.toMatch(/still/);
  });
  it("uses her own targets", () => {
    expect(whyThisScore(deal("P021", {}, { flipTarget: 0.125 }))).toContain("(your minimum is 12.5%)");
  });
  it("names what is missing", () => {
    expect(whyThisScore(deal("P021", {}, {}, { monthlyRent: null }))).toBe(
      "It qualifies: 49.3% as a flip (your minimum is 10%). The rental can't be scored. Rent is missing.",
    );
    expect(whyThisScore(deal("P010", {}, {}, { monthlyRent: null }))).toBe(
      "It is below your minimum: a loss as a flip. The rental can't be scored. Rent is missing.",
    );
    expect(whyThisScore(deal("P021", {}, {}, { listPrice: null }))).toBe("It can't be scored yet. Assumed purchase price is missing.");
    expect(whyThisScore(deal("P021", {}, {}, { resaleValue: null, monthlyRent: null }))).toBe(
      "It can't be scored yet. Resale value is missing. Rent is missing.",
    );
  });
  it("never tells her what to do", () => {
    for (const { id } of listings) expect(whyThisScore(deal(id))).not.toMatch(/should|recommend|better to|best to|flip it|rent it/i);
  });
});

describe("lines", () => {
  const sum = (lines: { amount: number }[]) => lines.reduce((total, line) => total + line.amount, 0);

  it("add up to the totals for every house", () => {
    for (const { id } of listings) {
      const d = deal(id);
      const flip = flipLines(d)!;
      const rental = rentalLines(d)!;
      expect(sum(flip.cash)).toBeCloseTo(d.result.flip!.cashIn, 6);
      expect(flip.top.amount - sum(flip.costs) - sum(flip.cash)).toBeCloseTo(d.result.flip!.profit, 6);
      expect(sum(rental.cash)).toBeCloseTo(d.result.rental!.cashIn, 6);
      expect(rental.top.amount - sum(rental.costs)).toBeCloseTo(d.result.rental!.profit, 6);
    }
  });
  it("show the assumption behind each amount", () => {
    const flip = flipLines(deal("P001"))!;
    expect(flip.costs[0].basis).toBe("7.5% of resale value");
    expect(flip.cash.map((l) => l.basis)).toEqual([
      "From the listing", "From the listing", "1.5% of price", "5 months. Each month: $182 tax, $382 insurance and $250 utilities",
    ]);
    const rental = rentalLines(deal("P001"))!;
    expect(rental.top.basis).toBe("12 months at $2,660");
    expect(rental.costs.map((l) => l.basis)).toEqual([
      "7.6% of rent", "8.5% of collected rent", "12% of rent", "1.4% of price a year", "Average for Texas",
    ]);
  });
  it("mark only the lines that use a changed value", () => {
    const changed = (d: ReturnType<typeof deal>) => {
      const flip = flipLines(d)!;
      return [flip.top, ...flip.costs, ...flip.cash].filter((l) => l.adjusted).map((l) => l.label);
    };
    expect(changed(deal("P001"))).toEqual([]);
    expect(changed(deal("P001", { insurance: 9000 }))).toEqual(["Holding costs"]);
    expect(changed(deal("P001", { price: 150000 }))).toEqual(["Assumed purchase price"]);
  });
  it("say where insurance came from", () => {
    const basis = (d: ReturnType<typeof deal>) => rentalLines(d)!.costs[4].basis;
    expect(basis(deal("P001", { insurance: 9000 }))).toBe("Your estimate");
    expect(basis(deal("P001", {}, { "insurance.TX": 5000 }))).toBe("From your settings");
  });
  it("are not shown when a value is missing", () => {
    const d = deal("P001", {}, {}, { repairs: null });
    expect(flipLines(d)).toBeNull();
    expect(rentalLines(d)).toBeNull();
    expect(missingValues(d.resolved.inputs, "flip")).toEqual(["repairs"]);
  });
});

describe("when there is no number", () => {
  it("break-even says why", () => {
    expect(breakEven(deal("P001")).value).toBe("11.2 years");
    expect(breakEven(deal("P001", { monthlyRent: 100 }))).toEqual({ value: "Never", note: "The rental loses money each year." });
    expect(breakEven(deal("P001", {}, {}, { monthlyRent: null }))).toEqual({ value: "Needs data", note: "Rent is missing." });
  });
  it("years to equal the flip says why", () => {
    expect(yearsToEqualFlip(deal("P001")).value).toBe("2.9 years");
    expect(yearsToEqualFlip(deal("P010")).note).toBe("There is no flip profit to match.");
    expect(yearsToEqualFlip(deal("P001", { monthlyRent: 100 })).value).toBe("Never");
    expect(yearsToEqualFlip(deal("P001", {}, {}, { resaleValue: null })).value).toBe("Needs data");
  });
  it("the highest price says why", () => {
    expect(offerNote(deal("P001", { resaleValue: 10000 }), "flip")).toBe("No price reaches your 10% minimum with these numbers.");
    expect(offerNote(deal("P001", {}, {}, { monthlyRent: null }), "rental")).toBe("Rent is missing.");
  });
});

describe("the highest qualifying price", () => {
  it("is never presented as a price to pay when it is above asking", () => {
    expect(offerNote(deal("P001"), "flip")).toBe("The asking price already reaches your 10% minimum. This is where it stops, not a price to offer.");
    expect(offerNote(deal("P021", { price: 275000 }), "flip")).toBe("Your assumed price of $275,000 is above this, so it misses your 10% minimum.");
    expect(offerNote(deal("P002"), "flip")).toBe("The asking price has to come down this much to reach your 10% minimum.");
  });
});

it("the market score note uses the typical return and not her target", () => {
  expect(marketScoreNote(deal("P001"), "rental")).toContain("rental benchmark (7.4% return)");
});

it("the days listed hint changes with time", () => {
  expect(new Set([1, 45, 80].map(negotiationHint)).size).toBe(3);
});

it("joins words", () => {
  expect(joinWords([])).toBe("");
  expect(joinWords(["a", "b"])).toBe("a and b");
  expect(joinWords(["a", "b", "c"])).toBe("a, b and c");
});
