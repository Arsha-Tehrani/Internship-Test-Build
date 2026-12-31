import { expect } from "vitest";
import type { DealResult, SettingsChanges } from ".";

// Keep the independent Python answer keys reproducible when regional estimates change.
export const fixtureCosts: SettingsChanges = {
  "taxRate.TX": 0.014, "insurance.TX": 4582,
  "taxRate.GA": 0.0079, "insurance.GA": 2301,
  "taxRate.TN": 0.0049, "insurance.TN": 3198,
  "taxRate.IN": 0.0076, "insurance.IN": 2869,
  "taxRate.MO": 0.0089, "insurance.MO": 3783,
};

/** One house in an answer key made by scripts/make_expected.py. null means "Needs data" or "never". */
export interface Answer {
  id: string;
  status: string;
  flipCashIn: number | null; flipProfit: number | null; flipReturn: number | null;
  flipScore: number | null; flipMarketScore: number | null; maxOfferFlip: number | null;
  rentalCashIn: number | null; rentalProfit: number | null; rentalReturn: number | null;
  rentalScore: number | null; rentalMarketScore: number | null; maxOfferRental: number | null;
  breakEvenYears: number | null; yearsToEqualFlip: number | null;
  houseScore: number | null; label: string; meetsATarget: boolean;
}

function within(actual: number | null | undefined, want: number | null, tolerance: number, what: string) {
  if (want === null) return expect(actual ?? null, what).toBeNull();
  expect(actual, what).toBeTypeOf("number");
  expect(Math.abs((actual as number) - want), `${what}: got ${actual}, want ${want}`).toBeLessThanOrEqual(tolerance);
}

export function expectAnswer({ flip, rental, ...house }: DealResult, want: Answer) {
  const money = 0.01, returns = 0.000001, scores = 0.001;
  within(flip?.cashIn, want.flipCashIn, money, "flipCashIn");
  within(flip?.profit, want.flipProfit, money, "flipProfit");
  within(flip?.return, want.flipReturn, returns, "flipReturn");
  within(flip?.score, want.flipScore, scores, "flipScore");
  within(flip?.marketScore, want.flipMarketScore, scores, "flipMarketScore");
  within(flip?.maxOffer, want.maxOfferFlip, money, "maxOfferFlip");
  within(rental?.cashIn, want.rentalCashIn, money, "rentalCashIn");
  within(rental?.profit, want.rentalProfit, money, "rentalProfit");
  within(rental?.return, want.rentalReturn, returns, "rentalReturn");
  within(rental?.score, want.rentalScore, scores, "rentalScore");
  within(rental?.marketScore, want.rentalMarketScore, scores, "rentalMarketScore");
  within(rental?.maxOffer, want.maxOfferRental, money, "maxOfferRental");
  within(rental?.breakEvenYears, want.breakEvenYears, scores, "breakEvenYears");
  within(house.yearsToEqualFlip, want.yearsToEqualFlip, scores, "yearsToEqualFlip");
  within(house.houseScore, want.houseScore, scores, "houseScore");
  expect(house.label).toBe(want.label);
  expect(house.meetsATarget).toBe(want.meetsATarget);
}

/** Fails on NaN or Infinity anywhere in a result. */
export function expectFinite(value: unknown, path = "result") {
  if (typeof value === "number") expect(Number.isFinite(value), `${path} = ${value}`).toBe(true);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) expectFinite(v, `${path}.${k}`);
}
