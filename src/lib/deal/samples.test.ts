import { describe, expect, it } from "vitest";
import { hasBadData, samples } from "../../../data/samples/load";
import { parseSeed } from "../seed-data";
import { calculateDeal, evaluateListing, rankDeals, resolveInputs, topDeals, type Listing } from ".";
import { expectAnswer, expectFinite, fixtureCosts } from "./test-answers";

/** The whole model on hundreds of invented houses: great, average, bad, suspicious and broken ones. */
describe.each(samples)("sample $name", ({ houses, ranking, listings: answers }) => {
  const listings = new Map(parseSeed(houses).map((listing) => [listing.id, listing]));
  const listing = (id: string) => listings.get(id) as Listing;
  const ranked = rankDeals([...listings.values()].map((l) => evaluateListing(l, fixtureCosts)));
  const inGroup = (group: string) => {
    const ids = houses.filter((house) => house.group === group).map((house) => house.id);
    expect(ids.length, group).toBeGreaterThan(0);
    return ranked.filter((deal) => ids.includes(deal.listing.id));
  };

  it.each(answers)("$id matches the answer key", (want) => {
    // The math itself, before the check for bad data decides whether to trust it.
    const result = calculateDeal(resolveInputs(listing(want.id), fixtureCosts, {}).inputs);
    expectAnswer(result, want);
    expectFinite(result);
  });

  /** The answer key sorts by house score alone. The app puts every house that qualifies first. */
  const qualifies = new Map(answers.map((answer) => [answer.id, answer.meetsATarget]));
  const bad = new Set(houses.filter(hasBadData).map((house) => house.id));
  const good = ranking.filter((id) => !bad.has(id));
  const expectedOrder = [...good.filter((id) => qualifies.get(id)), ...good.filter((id) => !qualifies.get(id))];

  it("asks to verify every house with a missing or impossible value, and no other", () => {
    expect(bad.size).toBeGreaterThan(0);
    expect(ranked.filter((deal) => deal.dataIssues.length > 0).map((deal) => deal.listing.id).sort()).toEqual([...bad].sort());
  });

  it("ranks qualifying houses first, each part in the answer key's order, with houses that can't be scored last", () => {
    expect(ranked.filter((deal) => deal.score !== null).map((deal) => deal.listing.id)).toEqual(expectedOrder);
    const available = expectedOrder.filter((id) => listing(id).status !== "Pending");
    expect(ranked.filter((deal) => deal.rank !== null).map((deal) => deal.listing.id)).toEqual(available);
    expect(ranked.filter((deal) => deal.rank !== null).map((deal) => deal.rank)).toEqual(available.map((_, i) => i + 1));
    expect(ranked.slice(good.length).every((deal) => deal.rank === null)).toBe(true);
  });

  it("only pins houses that are for sale and scored", () => {
    const status = (id: string) => houses.find((house) => house.id === id)?.status;
    expect(topDeals(ranked).map((deal) => deal.listing.id)).toEqual(expectedOrder.filter((id) => status(id) !== "Pending").slice(0, 3));
  });

  it("gives each kind of house the label a person would", () => {
    const labels = {
      "great both ways": "both", "good both ways": "both", "good flip, bad rental": "flip", "good rental, bad flip": "rental",
      average: "neither", "weak both ways": "neither", "loses money both ways": "neither",
    };
    for (const [group, label] of Object.entries(labels)) for (const deal of inGroup(group)) expect(calculateDeal(deal.resolved.inputs).label, deal.listing.id).toBe(label);
  });

  it("scores great above good, good above average, average above weak, and a loss at 0", () => {
    const average = (group: string) => inGroup(group).reduce((sum, deal) => sum + (deal.result.houseScore ?? 0), 0) / inGroup(group).length;
    const order = ["great both ways", "good both ways", "average", "weak both ways", "loses money both ways"].map(average);
    expect(order).toEqual([...order].sort((a, b) => b - a));
    expect(order.at(-1)).toBe(0);
  });

  it("asks to verify every house that is too good to be true", () => {
    for (const deal of inGroup("too good to be true")) {
      expect(deal.flags.map((flag) => flag.id), deal.listing.id).toEqual(expect.arrayContaining(["flip-too-good", "rental-too-good"]));
    }
  });

  it("paying the most you can pay lands exactly on the target", () => {
    for (const { listing: house, result } of ranked) {
      for (const [side, target] of [["flip", 0.1], ["rental", 0.08]] as const) {
        const price = result[side]?.maxOffer ?? 0;
        if (price > 0) expect(evaluateListing(house, fixtureCosts, { price }).result[side]?.return, `${house.id} ${side}`).toBeCloseTo(target, 9);
      }
    }
  });

  it("never scores a house higher when it gets worse", () => {
    for (const { listing: house, result, resolved } of ranked) {
      const { price, repairs, resaleValue, monthlyRent } = resolved.inputs;
      const worse = [
        price !== null && { price: price * 1.1 }, repairs !== null && { repairs: repairs + 10_000 },
        resaleValue !== null && { resaleValue: resaleValue * 0.9 }, monthlyRent !== null && { monthlyRent: monthlyRent * 0.9 },
      ];
      for (const change of worse) {
        if (!change || result.houseScore === null) continue;
        const after = evaluateListing(house, fixtureCosts, change).result.houseScore;
        expect(after ?? 0, `${house.id} ${JSON.stringify(change)}`).toBeLessThanOrEqual(result.houseScore + 1e-9);
      }
    }
  });
});
