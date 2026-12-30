import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { evaluateListing, type HouseChanges, type Listing, type SettingsChanges } from "@/lib/deal";
import { parseSeed } from "@/lib/seed-data";
import {
  breakEven, flipLines, joinWords, marketScoreNote, missingValues, mostYouCanPay, negotiationHint, rentalLines, whyThisScore,
  yearsToEqualFlip,
} from "./explain";

const listings = parseSeed(properties);
const deal = (id: string, house: HouseChanges = {}, settings: SettingsChanges = {}, listing: Partial<Listing> = {}) =>
  evaluateListing({ ...listings.find((l) => l.id === id)!, ...listing }, settings, house);

describe("whyThisScore", () => {
  it("covers every label", () => {
    expect(whyThisScore(deal("P021"))).toBe(
      "It meets both of your targets: 49.3% as a flip (you want 10%) and 12.0% a year as a rental (you want 8%).",
    );
    expect(whyThisScore(deal("P011"))).toMatch(/^It meets your flip target but not your rental target: 35\.4% as a flip/);
    expect(whyThisScore(deal("P027"))).toMatch(/^It meets your rental target but not your flip target: 6\.7% as a flip/);
    expect(whyThisScore(deal("P002"))).toMatch(/^It misses both of your targets: 4\.7% as a flip/);
  });
  it("says when a side loses money", () => {
    expect(whyThisScore(deal("P010"))).toBe("It misses both of your targets: a loss as a flip and 2.9% a year as a rental (you want 8%).");
  });
  it("explains a score over 50 that still misses both targets", () => {
    expect(whyThisScore(deal("P026"))).toMatch(/The house score is still 51 because both come close\.$/);
    expect(whyThisScore(deal("P002"))).not.toMatch(/still/);
  });
  it("uses her own targets", () => {
    expect(whyThisScore(deal("P021", {}, { flipTarget: 0.125 }))).toContain("(you want 12.5%)");
  });
  it("names what is missing", () => {
    expect(whyThisScore(deal("P021", {}, {}, { monthlyRent: null }))).toBe(
      "It meets your flip target: 49.3% as a flip (you want 10%). The rental can't be scored. Rent is missing.",
    );
    expect(whyThisScore(deal("P010", {}, {}, { monthlyRent: null }))).toBe(
      "It misses your flip target: a loss as a flip. The rental can't be scored. Rent is missing.",
    );
    expect(whyThisScore(deal("P021", {}, {}, { listPrice: null }))).toBe("It can't be scored yet. Purchase price is missing.");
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
    expect(changed(deal("P001", { price: 150000 }))).toEqual(["Purchase price"]);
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
  it("most she can pay says why", () => {
    expect(mostYouCanPay(deal("P001", { resaleValue: 10000 }), "flip").value).toBe("$0");
    expect(mostYouCanPay(deal("P001", {}, {}, { monthlyRent: null }), "rental").value).toBe("Needs data");
  });
});

describe("mostYouCanPay", () => {
  it("compares with the price", () => {
    expect(mostYouCanPay(deal("P001"), "flip")).toEqual({
      value: "$181,647",
      note: "The highest price that still reaches your 10% target. That is $25,647 more than the purchase price.",
    });
    expect(mostYouCanPay(deal("P002"), "flip").note).toMatch(/less than the purchase price/);
  });
  it("paying the amount shown reaches the target for every house", () => {
    for (const { id } of listings) {
      for (const side of ["flip", "rental"] as const) {
        const price = Number(mostYouCanPay(deal(id), side).value.replace(/[$,]/g, ""));
        if (price > 0) expect(deal(id, { price }).result[side]!.score).toBeGreaterThanOrEqual(50);
      }
    }
  });
});

it("the market score note uses the typical return and not her target", () => {
  expect(marketScoreNote(deal("P001"), "rental")).toContain("typical rental nationally (7.4% return)");
});

it("the days listed hint changes with time", () => {
  expect(new Set([1, 45, 80].map(negotiationHint)).size).toBe(3);
});

it("joins words", () => {
  expect(joinWords([])).toBe("");
  expect(joinWords(["a", "b"])).toBe("a and b");
  expect(joinWords(["a", "b", "c"])).toBe("a, b and c");
});
