import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { samples } from "../../../data/samples/load";
import { parseSeed } from "../seed-data";
import {
  calculateFlip, calculateRental, combineScores, evaluateListing, flagsFor, formatGap, FULL_VIEW, maxOffer, nearMiss, NEAR_MISS, P_FLIP, P_RENTAL,
  qualifies, rankDeals, resolveInputs, scoreReturn, SETTING_FIELDS, SIDES, stressTest, topDeals,
  type DealInputs, type HouseChanges, type Listing, type SettingsChanges, type View,
} from ".";

const listings = parseSeed(properties);
const byId = (id: string) => listings.find((l) => l.id === id) as Listing;
const everyHouse = [...listings, ...samples.flatMap((sample) => parseSeed(sample.houses))];
const deals = (settings: SettingsChanges = {}, houses: Record<string, HouseChanges> = {}, from = listings) =>
  from.map((l) => evaluateListing(l, settings, houses[l.id]));
const ids = (list: { listing: Listing }[]) => list.map((d) => d.listing.id);
const view = (strategy: View["strategy"], maxCash: number | null = null): View => ({ strategy, maxCash });
const cash = (id: string) => {
  const { flip, rental } = evaluateListing(byId(id)).result;
  return { flip: Math.round(flip!.cashIn), rental: Math.round(rental!.cashIn) };
};

describe("qualification", () => {
  it.each([
    ["exactly at the minimum", 0.1, true],
    ["just below it", 0.1 - 1e-9, false],
    ["just above it", 0.1 + 1e-9, true],
    ["a loss", -0.05, false],
    ["no return", null, false],
    ["not a number", NaN, false],
  ])("%s", (_, rate, want) => expect(qualifies(rate, 0.1)).toBe(want));

  it("uses the unrounded return, so 9.96% shows as 10.0% but does not qualify", () => {
    expect(qualifies(0.0996, 0.1)).toBe(false);
    expect(formatGap(0.0999, 0.1, false)).toBe("Just below");
  });

  it("covers both, flip only, rental only and neither", () => {
    const sides = (id: string) => {
      const { flip, rental } = evaluateListing(byId(id)).result;
      return [flip!.qualified, rental!.qualified];
    };
    expect(sides("P021")).toEqual([true, true]);
    expect(sides("P011")).toEqual([true, false]);
    expect(sides("P027")).toEqual([false, true]);
    expect(sides("P026")).toEqual([false, false]);
  });

  it("does not follow the house score: P026 with full backup weight scores over 50 and does not qualify", () => {
    const deal = rankDeals(deals({ k: 1 })).find((d) => d.listing.id === "P026")!;
    expect(deal.score).toBeGreaterThan(50);
    expect(deal.qualified).toBe(false);
  });

  it("does not move when k changes", () => {
    const qualified = (k: number) => ids(rankDeals(deals({ k })).filter((d) => d.qualified)).sort();
    expect(qualified(0)).toEqual(qualified(1));
  });

  it("agrees with a base score of 50 on every house, since both come from the same return", () => {
    for (const { result } of deals({}, {}, everyHouse)) for (const side of SIDES) {
      const found = result[side];
      if (found?.baseScore != null && Math.abs(found.baseScore - 50) > 1e-6) expect(found.qualified).toBe(found.baseScore > 50);
    }
  });
});

describe("the ranking in each view", () => {
  it("puts every qualifying house ahead of one that only has a good house score", () => {
    // Two near misses add up to more than one option that only just qualifies.
    const nearly = { ...byId("P026"), id: "NEAR" };
    const target = maxOffer(evaluateListing(byId("P020")), "flip")!.most;
    const list = [evaluateListing(nearly, {}, { price: 172_500 }), evaluateListing(byId("P020"), {}, { price: target })];
    const ranked = rankDeals(list);
    expect(ranked.map((d) => d.qualified)).toEqual([true, false]);
    expect(ranked[0].score!).toBeLessThan(ranked[1].score!);
    expect(ranked.map((d) => d.rank)).toEqual([1, 2]);
  });

  it("ranks by the flip or rental score alone when she asks for one", () => {
    expect(ids(topDeals(rankDeals(deals())))).toEqual(["P023", "P021", "P004"]);
    expect(ids(topDeals(rankDeals(deals(), view("flip"))))).toEqual(["P023", "P021", "P004"]);
    expect(ids(topDeals(rankDeals(deals(), view("rental"))))).toEqual(["P021", "P004", "P023"]);
    for (const side of SIDES) for (const deal of rankDeals(deals(), view(side))) {
      expect(deal.side).toBe(side);
      expect(deal.stronger).toBe(false);
      expect(deal.score).toBe(deal.result[side]!.score);
      expect(deal.qualified).toBe(deal.result[side]!.qualified);
    }
  });

  it("shows the better option in Both", () => {
    const ranked = rankDeals(deals());
    const side = (id: string) => ranked.find((d) => d.listing.id === id)!.side;
    expect([side("P021"), side("P023"), side("P027")]).toEqual(["flip", "flip", "rental"]);
  });

  it("orders equal scores by id, whatever order they arrive in", () => {
    const twins = ["C", "A", "B"].map((id) => evaluateListing({ ...byId("P021"), id }));
    expect(ids(rankDeals(twins))).toEqual(["A", "B", "C"]);
    expect(ids(rankDeals([...twins].reverse()))).toEqual(["A", "B", "C"]);
  });
});

describe("the top 3", () => {
  const top = (settings: SettingsChanges, from = listings) => topDeals(rankDeals(deals(settings, {}, from)));
  const available = (count: number, settings: SettingsChanges) =>
    rankDeals(deals(settings)).filter((d) => d.qualified && d.listing.status !== "Pending").length === count;

  it.each([
    ["more than three qualify", {}, 12, 3],
    ["exactly three", { flipTarget: 0.37, rentalTarget: 0.5 }, 3, 3],
    ["two", { flipTarget: 0.4, rentalTarget: 0.5 }, 2, 2],
    ["one", { flipTarget: 0.5, rentalTarget: 0.5 }, 1, 1],
    ["none", { flipTarget: 1, rentalTarget: 0.5 }, 0, 0],
  ])("%s", (_, settings, count, recommended) => {
    expect(available(count, settings)).toBe(true);
    const picks = top(settings);
    expect(picks).toHaveLength(3);
    // Qualifying ones first, then the closest others.
    expect(picks.map((d) => d.qualified)).toEqual([0, 1, 2].map((i) => i < recommended));
    expect(new Set(ids(picks)).size).toBe(3);
  });

  it("shows fewer when fewer are left, and never a pending one", () => {
    expect(ids(top({}, listings.slice(0, 2)))).toHaveLength(2);
    expect(top({}, listings.filter((l) => l.status === "Pending"))).toEqual([]);
  });
});

describe("the cash limit", () => {
  const find = (id: string, limit: number | null, strategy: View["strategy"] = "both") =>
    rankDeals(deals(), view(strategy, limit)).find((d) => d.listing.id === id);

  it("does nothing when it is off", () => {
    expect(rankDeals(deals(), view("both", null))).toEqual(rankDeals(deals(), FULL_VIEW));
  });

  it("includes a house that needs exactly the limit, and not one dollar less", () => {
    const { flip } = cash("P023");
    expect(find("P023", flip, "flip")).toBeDefined();
    expect(find("P023", flip - 1, "flip")).toBeUndefined();
  });

  it("drops only the option that costs too much, and ranks the house by the other", () => {
    const { flip, rental } = cash("P023");
    expect(rental).toBeLessThan(flip);
    const deal = find("P023", flip - 1)!;
    expect(deal).toMatchObject({ side: "rental", stronger: false, overCash: ["flip"], qualified: true });
    expect(deal.score).toBeCloseTo(deal.result.rental!.score!, 10);
  });

  it("does not call a house qualified because of an option she can't pay for", () => {
    // P011 only works as a flip.
    const deal = find("P011", cash("P011").flip - 1)!;
    expect(deal.side).toBe("rental");
    expect(deal.qualified).toBe(false);
  });

  it("leaves out a house when both options cost too much", () => {
    expect(find("P023", cash("P023").rental - 1)).toBeUndefined();
    expect(rankDeals(deals(), view("both", 1))).toEqual([]);
  });

  it("works together with a strategy", () => {
    for (const deal of rankDeals(deals(), view("rental", 200_000))) {
      expect(deal.side).toBe("rental");
      expect(Math.round(deal.result.rental!.cashIn)).toBeLessThanOrEqual(200_000);
    }
  });

  it("never shows an option above the limit, for any house at any limit", () => {
    for (const limit of [60_000, 150_000, 200_000, 400_000]) for (const deal of rankDeals(deals({}, {}, everyHouse), view("both", limit))) {
      expect(Math.round(deal.result[deal.side!]!.cashIn), deal.listing.id).toBeLessThanOrEqual(limit);
    }
  });

  it("limits the cash she needs, not the price", () => {
    // Listed at $134,000, but it takes about $152,000 to rent it out.
    expect(byId("P023").listPrice).toBe(134_000);
    expect(find("P023", 140_000)).toBeUndefined();
  });
});

describe("warning levels", () => {
  const flags = (settings: SettingsChanges) => deals(settings).map((d) => d.flags.map((f) => f.id));

  it("change the flags and nothing else", () => {
    const changed = { flipWarning: 0.2, rentalWarning: 0.05 };
    expect(flags(changed)).not.toEqual(flags({}));
    const numbers = (settings: SettingsChanges) => rankDeals(deals(settings)).map(({ result, rank, score, qualified, side }) => ({ result, rank, score, qualified, side }));
    expect(numbers(changed)).toEqual(numbers({}));
  });

  it("name the level she set", () => {
    const flag = evaluateListing(byId("P021"), { flipWarning: 0.125 }).flags.find((f) => f.id === "flip-too-good")!;
    expect(flag.detail).toBe("49.3% is over your 12.5% warning level. Check the resale value and the repairs.");
  });

  it("leave the checks on the listing itself alone", () => {
    expect(evaluateListing(byId("P023"), { flipWarning: 5, rentalWarning: 2 }).flags.map((f) => f.id)).toEqual(["stale-new"]);
  });

  it("only show flags about the option she is looking at", () => {
    const deal = evaluateListing(byId("P021"));
    expect(flagsFor(deal, "both")).toHaveLength(3);
    expect(flagsFor(deal, "flip").map((f) => f.id)).toEqual(["flip-too-good", "stale-new"]);
    expect(flagsFor(deal, "rental").map((f) => f.id)).toEqual(["rental-too-good", "stale-new"]);
  });
});

describe("the most she can pay", () => {
  it("qualifies at the whole-dollar price shown, and not $1 above it, for every house", () => {
    let checked = 0;
    for (const listing of everyHouse) for (const settings of [{}, { flipTarget: 0.35, rentalTarget: 0.12 }]) for (const side of SIDES) {
      const offer = maxOffer(evaluateListing(listing, settings), side);
      if (!offer || offer.most === 0) continue;
      const at = (price: number) => evaluateListing(listing, settings, { price }).result[side]!;
      expect(at(offer.most).qualified, `${listing.id} ${side} at ${offer.most}`).toBe(true);
      expect(at(offer.most + 1).qualified, `${listing.id} ${side} above ${offer.most}`).toBe(false);
      checked++;
    }
    expect(checked).toBeGreaterThan(500);
  });

  it("compares with the asking price, not with a price she typed in", () => {
    const offer = maxOffer(evaluateListing(byId("P026"), {}, { price: 100_000 }), "flip")!;
    expect(offer.asking).toBe(176_000);
    expect(offer.reduction).toBe(176_000 - offer.most);
    expect(offer.reductionRate).toBeCloseTo(offer.reduction! / 176_000, 12);
  });

  it("needs no discount for a house that already qualifies", () => {
    const offer = maxOffer(evaluateListing(byId("P021")), "flip")!;
    expect(offer.most).toBeGreaterThan(offer.asking!);
    expect(offer).toMatchObject({ reduction: 0, reductionRate: 0 });
  });

  it("says 0 when no price works, and nothing when a value is missing", () => {
    expect(maxOffer(evaluateListing(byId("P021"), {}, { resaleValue: 1000 }), "flip")).toMatchObject({ most: 0, reduction: null, reductionRate: null });
    expect(maxOffer(evaluateListing({ ...byId("P021"), resaleValue: null }), "flip")).toBeNull();
    expect(maxOffer(evaluateListing({ ...byId("P021"), monthlyRent: NaN }), "rental")).toBeNull();
    const noPrice = maxOffer(evaluateListing({ ...byId("P021"), listPrice: null }, {}, { price: 150_000 }), "flip")!;
    expect(noPrice).toMatchObject({ asking: null, reduction: null });
    expect(noPrice.most).toBeGreaterThan(0);
  });

  it("points out a small discount that would be enough, and only a small one", () => {
    expect(nearMiss(evaluateListing(byId("P026")), SIDES)).toMatchObject({ side: "flip", asking: 176_000 });
    expect(nearMiss(evaluateListing(byId("P026")), ["rental"])).toMatchObject({ side: "rental" });
    expect(nearMiss(evaluateListing(byId("P010")), SIDES)).toBeNull();
    expect(nearMiss(evaluateListing(byId("P021")), SIDES)).toBeNull();
    for (const deal of deals({}, {}, everyHouse)) expect(nearMiss(deal, SIDES)?.reductionRate ?? 0).toBeLessThanOrEqual(NEAR_MISS);
  });
});

describe("stress tests", () => {
  const inputs = resolveInputs(byId("P006"), {}, {}).inputs;

  it("start from the current numbers", () => {
    for (const side of SIDES) {
      const [base] = stressTest(inputs, side)!.rows;
      const now = evaluateListing(byId("P006")).result[side]!;
      expect(base).toMatchObject({ profit: now.profit, return: now.return, difference: 0, qualified: now.qualified });
    }
  });

  it("recalculate every cost that depends on the changed value", () => {
    const [base, repairs, resale, longer, all] = stressTest(inputs, "flip")!.rows;
    const { repairs: r, resaleValue, sellingRate, price, taxRate, insurance, monthlyUtilities } = inputs as Record<keyof DealInputs, number>;
    const month = (price * taxRate) / 12 + insurance / 12 + monthlyUtilities;
    expect(repairs.difference).toBeCloseTo(-0.25 * r, 6);
    // Selling costs are a share of the resale value, so they shrink with it.
    expect(resale.difference).toBeCloseTo(-0.1 * resaleValue * (1 - sellingRate), 6);
    expect(longer.difference).toBeCloseTo(-2 * month, 6);
    expect(all.difference).toBeCloseTo(repairs.difference + resale.difference + longer.difference, 6);
    // More cash goes in too, so the return drops by more than the profit alone explains.
    const cashIn = calculateFlip(inputs)!.cashIn;
    expect(repairs.return).toBeCloseTo((base.profit - 0.25 * r) / (cashIn + 0.25 * r), 12);
    expect(repairs.return).toBeLessThan((base.profit - 0.25 * r) / cashIn);
  });

  it("do the same for a rental", () => {
    const [, rent, running, empty, all] = stressTest(inputs, "rental")!.rows;
    const now = calculateRental(inputs)!;
    const { managementRate } = inputs as Record<keyof DealInputs, number>;
    // Vacancy, management and maintenance are all shares of the rent.
    expect(rent.difference).toBeCloseTo(-0.1 * (now.grossRent - now.vacancy - now.management - now.maintenance), 6);
    expect(running.difference).toBeCloseTo(-0.15 * (now.management + now.maintenance + now.propertyTax + now.insurance), 6);
    expect(empty.difference).toBeCloseTo((-now.grossRent / 12) * (1 - managementRate), 6);
    expect(all.profit).toBeLessThan(Math.min(rent.profit, running.profit, empty.profit));
  });

  it("never change the inputs they are given", () => {
    const frozen = Object.freeze({ ...inputs });
    const before = JSON.stringify(frozen);
    for (const side of SIDES) stressTest(frozen, side);
    expect(JSON.stringify(frozen)).toBe(before);
  });

  it("say what breaks the deal", () => {
    const say = (id: string, side: "flip" | "rental") => stressTest(resolveInputs(byId(id), {}, {}).inputs, side)!.observation;
    expect(say("P006", "flip")).toMatch(/ would bring this flip below your minimum\.$/);
    expect(say("P026", "flip")).toBe("This flip is already below your minimum.");
    expect(say("P021", "rental")).toMatch(/stays above your minimum|would bring this rental below/);
  });

  it("have nothing to say without a base case, and never show NaN", () => {
    expect(stressTest({ ...inputs, repairs: null }, "flip")).toBeNull();
    expect(stressTest({ ...inputs, price: 0, repairs: 0, holdingMonths: 0 }, "flip")).toBeNull();
    for (const l of everyHouse) for (const side of SIDES) {
      for (const row of stressTest(resolveInputs(l, {}, {}).inputs, side)?.rows ?? []) {
        for (const value of [row.profit, row.return, row.difference]) expect(Number.isFinite(value), l.id).toBe(true);
      }
    }
  });
});

describe("the score curves", () => {
  it("combines the adjusted strategy scores with the default curves", () => {
    expect([P_FLIP, P_RENTAL]).toEqual([0.9583180505978206, 2.960909192485572]);
    const { flip, rental, houseScore } = evaluateListing(byId("P021")).result;
    expect(houseScore).toBeCloseTo(combineScores(flip!.score!, rental!.score!, 0.3), 10);
  });

  const { flipCurve, rentalCurve } = SETTING_FIELDS;
  const corners = [flipCurve.min, flipCurve.max].flatMap((flip) => [rentalCurve.min, rentalCurve.max].map((rental) => ({ flipCurve: flip, rentalCurve: rental })));

  it("change scores and nothing else", () => {
    for (const settings of corners) for (const l of everyHouse) {
      const [before, after] = [evaluateListing(l), evaluateListing(l, settings)];
      for (const [side, curve, minimum, typical] of [["flip", settings.flipCurve, 0.1, 0.05], ["rental", settings.rentalCurve, 0.08, 0.074]] as const) {
        const [was, is] = [before.result[side], after.result[side]];
        if (!was || !is || is.return === null) continue;
        const baseScore = scoreReturn(is.return, minimum, curve);
        const stressScore = scoreReturn(is.stressReturn!, minimum, curve);
        expect(is, l.id).toEqual({
          ...was, baseScore, stressScore, score: 0.8 * baseScore + 0.2 * stressScore,
          marketScore: scoreReturn(is.return, typical, curve),
        });
      }
      expect(after.result.label, l.id).toBe(before.result.label);
      expect(after.flags, l.id).toEqual(before.flags);
    }
  });

  it("keep 50 at the minimum, and stay between 0 and 100, at both ends of their limits", () => {
    for (const { min, max } of [flipCurve, rentalCurve]) for (const p of [min, max]) {
      expect(scoreReturn(0.1, 0.1, p)).toBe(50);
      for (const r of [-1, 0, 1e-9, 0.05, 1, 50]) {
        expect(scoreReturn(r, 0.1, p)).toBeGreaterThanOrEqual(0);
        expect(scoreReturn(r, 0.1, p)).toBeLessThanOrEqual(100);
      }
    }
  });

  it("never make two of the 30 listings tie, at both ends of their limits", () => {
    for (const settings of corners) {
      const scores = listings.map((l) => evaluateListing(l, settings).result.houseScore);
      expect(new Set(scores).size, JSON.stringify(settings)).toBe(listings.length);
    }
  });
});
