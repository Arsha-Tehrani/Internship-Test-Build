import { qualifies } from "./qualify";
import { combineScores, scoreReturn } from "./score";
import type { DealInputs, DealLabel, DealResult, FlipResult, HouseKey, RentalResult } from "./types";

type Needed<K extends keyof DealInputs> = Record<K, number>;

/** Returns the values only if every one is a real number of 0 or more. */
function pick<K extends keyof DealInputs>(inputs: DealInputs, keys: readonly K[]): Needed<K> | null {
  const out = {} as Needed<K>;
  for (const key of keys) {
    const value = inputs[key];
    if (value === null || !Number.isFinite(value) || value < 0) return null;
    out[key] = value;
  }
  return out;
}

export const FLIP_INPUTS = [
  "price", "resaleValue", "repairs", "buyingRate", "sellingRate", "holdingMonths",
  "monthlyUtilities", "taxRate", "insurance",
] as const satisfies readonly HouseKey[];

export const RENTAL_INPUTS = [
  "price", "repairs", "monthlyRent", "buyingRate", "taxRate", "insurance",
  "vacancyRate", "managementRate", "maintenanceRate",
] as const satisfies readonly HouseKey[];

export function calculateFlip(inputs: DealInputs): FlipResult | null {
  const v = pick(inputs, [...FLIP_INPUTS, "flipTarget", "flipTypical", "flipCurve"]);
  if (!v) return null;

  const buyingCosts = v.price * v.buyingRate;
  const holdingCosts = v.holdingMonths * ((v.price * v.taxRate) / 12 + v.insurance / 12 + v.monthlyUtilities);
  const sellingCosts = v.resaleValue * v.sellingRate;
  const cashIn = v.price + v.repairs + buyingCosts + holdingCosts;
  const profit = v.resaleValue - sellingCosts - cashIn;
  const returnRate = cashIn > 0 ? profit / cashIn : null;

  const maxOffer =
    ((v.resaleValue - sellingCosts) / (1 + v.flipTarget) -
      v.repairs -
      v.holdingMonths * (v.insurance / 12 + v.monthlyUtilities)) /
    (1 + v.buyingRate + (v.holdingMonths * v.taxRate) / 12);

  return {
    resaleValue: v.resaleValue,
    sellingCosts,
    price: v.price,
    repairs: v.repairs,
    buyingCosts,
    holdingCosts,
    cashIn,
    profit,
    return: returnRate,
    qualified: qualifies(returnRate, v.flipTarget),
    score: returnRate === null ? null : scoreReturn(returnRate, v.flipTarget, v.flipCurve),
    marketScore: returnRate === null ? null : scoreReturn(returnRate, v.flipTypical, v.flipCurve),
    maxOffer: Math.max(0, maxOffer),
  };
}

export function calculateRental(inputs: DealInputs): RentalResult | null {
  const v = pick(inputs, [...RENTAL_INPUTS, "rentalTarget", "rentalTypical", "rentalCurve"]);
  if (!v) return null;

  const buyingCosts = v.price * v.buyingRate;
  const cashIn = v.price + v.repairs + buyingCosts;
  const grossRent = v.monthlyRent * 12;
  const vacancy = grossRent * v.vacancyRate;
  const management = (grossRent - vacancy) * v.managementRate;
  const maintenance = grossRent * v.maintenanceRate;
  const propertyTax = v.price * v.taxRate;
  const profit = grossRent - vacancy - management - maintenance - propertyTax - v.insurance;
  const returnRate = cashIn > 0 ? profit / cashIn : null;

  const maxOfferDivisor = v.taxRate + v.rentalTarget * (1 + v.buyingRate);
  const maxOffer = maxOfferDivisor > 0 ? (profit + propertyTax - v.rentalTarget * v.repairs) / maxOfferDivisor : 0;

  return {
    grossRent,
    vacancy,
    management,
    maintenance,
    propertyTax,
    insurance: v.insurance,
    profit,
    price: v.price,
    repairs: v.repairs,
    buyingCosts,
    cashIn,
    return: returnRate,
    qualified: qualifies(returnRate, v.rentalTarget),
    score: returnRate === null ? null : scoreReturn(returnRate, v.rentalTarget, v.rentalCurve),
    marketScore: returnRate === null ? null : scoreReturn(returnRate, v.rentalTypical, v.rentalCurve),
    breakEvenYears: profit > 0 ? cashIn / profit : null,
    maxOffer: Math.max(0, maxOffer),
  };
}

function labelFor(flip: FlipResult | null, rental: RentalResult | null): DealLabel {
  if (flip?.qualified && rental?.qualified) return "both";
  if (flip?.qualified) return "flip";
  if (rental?.qualified) return "rental";
  // Don't claim a house misses a minimum we could not check.
  return (flip?.return ?? null) === null || (rental?.return ?? null) === null ? "needs-data" : "neither";
}

export function calculateDeal(inputs: DealInputs): DealResult {
  const flip = calculateFlip(inputs);
  const rental = calculateRental(inputs);
  const flipScore = flip?.score ?? null;
  const rentalScore = rental?.score ?? null;

  const f = flipScore ?? 0;
  const r = rentalScore ?? 0;
  const scorable = (flipScore !== null || rentalScore !== null) && inputs.k !== null && Number.isFinite(inputs.k);

  return {
    flip,
    rental,
    houseScore: scorable ? combineScores(f, r, inputs.k as number) : null,
    stronger: f === r ? null : f > r ? "flip" : "rental",
    label: labelFor(flip, rental),
    meetsATarget: Boolean(flip?.qualified || rental?.qualified),
    yearsToEqualFlip: flip && rental && flip.profit > 0 && rental.profit > 0 ? flip.profit / rental.profit : null,
  };
}
