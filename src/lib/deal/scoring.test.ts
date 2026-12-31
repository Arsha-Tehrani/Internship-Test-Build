import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { parseSeed } from "../seed-data";
import {
  adjustedScore, calculateDeal, combineScores, evaluateListing, maxOffer, P_FLIP, P_RENTAL,
  qualifies, rankDeals, scoreReturn, SIDES, stressTest,
} from ".";

const listing = parseSeed(properties)[0];

describe("base score curves", () => {
  it.each([
    [0.1, 0.35, P_FLIP],
    [0.08, 0.12, P_RENTAL],
  ])("anchors at %f and %f and increases monotonically", (minimum, high, exponent) => {
    expect(scoreReturn(-1, minimum, exponent)).toBe(0);
    expect(scoreReturn(0, minimum, exponent)).toBe(0);
    expect(scoreReturn(minimum, minimum, exponent)).toBe(50);
    expect(scoreReturn(high, minimum, exponent)).toBeCloseTo(90, 10);
    let last = 0;
    for (let i = 1; i <= 500; i++) {
      const score = scoreReturn(i / 1000, minimum, exponent);
      expect(score).toBeGreaterThanOrEqual(last);
      expect(score).toBeLessThanOrEqual(100);
      last = score;
    }
    expect(scoreReturn(minimum + 1e-10, minimum, exponent)).toBeGreaterThan(50);
  });

  it.each([0, -1, NaN, Infinity, -Infinity])("rejects invalid minima and exponents (%s)", (bad) => {
    expect(scoreReturn(0.1, bad, 1)).toBe(0);
    expect(scoreReturn(0.1, 0.1, bad)).toBe(0);
    expect(qualifies(0.1, bad)).toBe(false);
    const { inputs } = evaluateListing(listing).resolved;
    expect(calculateDeal({ ...inputs, flipTarget: bad, rentalTarget: bad }).houseScore).toBeNull();
  });

  it("does not rank an infinite return as a perfect deal", () => {
    expect(scoreReturn(Infinity, 0.1, 1)).toBe(0);
  });
});

describe("downside and combined scores", () => {
  it.each([[90, 40, 80], [50, 0, 40], [50, 50, 50]])("weights %i and %i to get %i", (a, b, expected) => {
    expect(adjustedScore(a, b)).toBe(expected);
  });

  it.each([[80, 60, 83.6], [80, 0, 80], [100, 76, 100]])("combines %i and %i symmetrically", (a, b, expected) => {
    expect(combineScores(a, b, 0.3)).toBe(expected);
    expect(combineScores(b, a, 0.3)).toBe(expected);
  });

  it.each(SIDES)("uses the combined %s scenario exactly once with custom settings", (side) => {
    const { result, resolved: { inputs } } = evaluateListing(listing, {
      flipTarget: 0.15, rentalTarget: 0.07, flipCurve: 1.35, rentalCurve: 2.25,
    }, { taxRate: 0.009, insurance: 1200 });
    const strategy = result[side]!;
    const rows = stressTest(inputs, side)!.rows;
    const target = inputs[`${side}Target`]!;
    const curve = inputs[`${side}Curve`]!;
    const baseScore = scoreReturn(rows[0].return, target, curve);
    const stressScore = scoreReturn(rows.at(-1)!.return, target, curve);
    expect(strategy).toMatchObject({
      return: rows[0].return, profit: rows[0].profit, stressReturn: rows.at(-1)!.return,
      baseScore, stressScore, score: 0.8 * baseScore + 0.2 * stressScore,
    });
  });

  it("qualifies a 10% flip at 40 adjusted points and preserves the exact whole-dollar offer", () => {
    const deal = evaluateListing(listing, {}, {
      price: 100_000, repairs: 0, resaleValue: 110_000, buyingRate: 0, sellingRate: 0, holdingMonths: 0,
    });
    expect(deal.result.flip).toMatchObject({ return: 0.1, baseScore: 50, stressScore: 0, score: 40 });
    expect(maxOffer(deal, "flip")!.most).toBe(100_000);
    expect(rankDeals([deal], { strategy: "flip", maxCash: 100_000 })[0]).toMatchObject({ score: 40, qualified: true });
  });

  it("orders by unrounded scores even when the displayed scores tie", () => {
    const deals = ["A", "Z"].map((id, i) => evaluateListing({ ...listing, id }, {}, { resaleValue: 275_000 + i * 0.01 }));
    const [first, second] = rankDeals(deals, { strategy: "flip", maxCash: null });
    expect(first.listing.id).toBe("Z");
    expect(first.score!).toBeGreaterThan(second.score!);
    expect(first.score!).toBeCloseTo(second.score!, 3);
  });

  it("ignores even missing market benchmarks in scoring and qualification", () => {
    const { inputs } = evaluateListing(listing).resolved;
    const normal = calculateDeal(inputs);
    const missing = calculateDeal({ ...inputs, flipTypical: null, rentalTypical: NaN });
    expect(missing).toEqual({
      ...normal,
      flip: { ...normal.flip, marketScore: null },
      rental: { ...normal.rental, marketScore: null },
    });
  });
});
