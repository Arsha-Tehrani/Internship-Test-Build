import {
  FLIP_INPUTS, formatMoney, formatPercent, formatScore, formatYears, HOUSE_FIELDS, maxOffer, MEETS_TARGET, RENTAL_INPUTS, SETTING_FIELDS,
  type Deal, type DealInputs, type HouseKey, type ResolvedInputs, type ResolvedValue, type Side,
} from "@/lib/deal";
import { geographyFor } from "@/lib/deal/geography";
import { fieldText, inputText } from "@/lib/field-text";

/** Turns results into plain words. Display only: nothing here feeds the math. */

export type { Side };

const NEEDED: Record<Side, readonly HouseKey[]> = { flip: FLIP_INPUTS, rental: RENTAL_INPUTS };

export function joinWords(words: string[]): string {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** The values a side needs but does not have, e.g. ["repairs"]. Empty when it can be worked out. */
export function missingValues(inputs: DealInputs, side: Side): string[] {
  return NEEDED[side]
    .filter((key) => {
      const value = inputs[key];
      return value === null || !Number.isFinite(value) || value < 0;
    })
    .map((key) => HOUSE_FIELDS[key].label.toLowerCase());
}

/** "Rent is missing." Says why a side can't be scored. */
export function whyNoScore(deal: Deal, side: Side): string {
  const missing = missingValues(deal.resolved.inputs, side);
  if (missing.length === 0) return "No cash goes in, so there is no return to work out.";
  const text = joinWords(missing);
  return `${text[0].toUpperCase()}${text.slice(1)} ${missing.length > 1 ? "are" : "is"} missing.`;
}

/** A minimum as it is set: "10%", not "10.0%". */
export const targetText = (inputs: DealInputs, side: Side) =>
  side === "flip"
    ? inputText(SETTING_FIELDS.flipTarget, inputs.flipTarget)
    : inputText(SETTING_FIELDS.rentalTarget, inputs.rentalTarget);

const typicalText = (inputs: DealInputs, side: Side) =>
  side === "flip"
    ? inputText(SETTING_FIELDS.flipTypical, inputs.flipTypical)
    : inputText(SETTING_FIELDS.rentalTypical, inputs.rentalTypical);

/** One plain sentence saying why a house scores the way it does. It never says to flip or to rent. */
export function whyThisScore(deal: Deal): string {
  const { result, resolved } = deal;
  const describe = (side: Side) => {
    const rate = result[side]?.return ?? null;
    const place = side === "flip" ? "as a flip" : "a year as a rental";
    if (rate === null) return null;
    if (rate < 0) return side === "flip" ? "a loss as a flip" : "a loss as a rental";
    return `${formatPercent(rate)} ${place} (your minimum is ${targetText(resolved.inputs, side)})`;
  };
  const flip = describe("flip");
  const rental = describe("rental");
  const flipMeets = result.flip?.qualified ?? false;
  const rentalMeets = result.rental?.qualified ?? false;

  if (!flip && !rental) {
    const reasons = [...new Set([whyNoScore(deal, "flip"), whyNoScore(deal, "rental")])];
    return `It can't be scored yet. ${reasons.join(" ")}`;
  }
  if (flip && rental) {
    if (flipMeets && rentalMeets) return `It qualifies both ways: ${flip} and ${rental}.`;
    if (flipMeets) return `It qualifies as a flip but not as a rental: ${flip} and ${rental}.`;
    if (rentalMeets) return `It qualifies as a rental but not as a flip: ${flip} and ${rental}.`;
    const misses = `It is below your minimum both ways: ${flip} and ${rental}.`;
    // Two near misses can add up to 50 or more. Without this line that looks like a mistake.
    return Number(formatScore(result.houseScore)) >= MEETS_TARGET
      ? `${misses} The house score is still ${formatScore(result.houseScore)} because both come close.`
      : misses;
  }
  const other: Side = flip ? "rental" : "flip";
  const meets = flipMeets || rentalMeets;
  return `It ${meets ? "qualifies" : "is below your minimum"}: ${flip ?? rental}. The ${other} can't be scored. ${whyNoScore(deal, other)}`;
}

/** Why there is no break-even, or how long it takes. */
export function breakEven(deal: Deal): { value: string; note: string } {
  const { rental } = deal.result;
  if (!rental) return { value: "Needs data", note: whyNoScore(deal, "rental") };
  if (rental.breakEvenYears === null) {
    return {
      value: "Never",
      note: rental.profit < 0 ? "The rental loses money each year." : "The rental makes no profit.",
    };
  }
  return { value: formatYears(rental.breakEvenYears), note: "Rental profit needed to pay back the cash you put in." };
}

export function yearsToEqualFlip(deal: Deal): { value: string; note: string } {
  const { flip, rental, yearsToEqualFlip: years } = deal.result;
  if (!flip) return { value: "Needs data", note: `We can't work out the flip profit. ${whyNoScore(deal, "flip")}` };
  if (!rental) return { value: "Needs data", note: whyNoScore(deal, "rental") };
  if (flip.profit <= 0) return { value: "Not available", note: "There is no flip profit to match." };
  if (years === null) return { value: "Never", note: "The rental makes no profit, so it never catches up." };
  return { value: formatYears(years), note: `Rental profit needed to add up to the ${formatMoney(flip.profit)} flip profit.` };
}

/** Says what the highest qualifying price means next to the asking price. It never suggests paying more than asking. */
export function offerNote(deal: Deal, side: Side): string {
  const offer = maxOffer(deal, side);
  if (!offer) return whyNoScore(deal, side);
  const target = targetText(deal.resolved.inputs, side);
  if (offer.most === 0) return `No price reaches your ${target} minimum with these numbers.`;
  if (offer.asking === null) return `The highest price that still reaches your ${target} minimum.`;
  const { price } = deal.resolved.inputs;
  if (offer.reduction === 0 && price !== null && price > offer.most) return `Your assumed price of ${formatMoney(price)} is above this, so it misses your ${target} minimum.`;
  if (offer.reduction === 0) return `The asking price already reaches your ${target} minimum. This is where it stops, not a price to offer.`;
  return `The asking price has to come down this much to reach your ${target} minimum.`;
}

export function marketScoreNote(deal: Deal, side: Side): string {
  return `Normal return ${formatPercent(deal.result[side]?.return)} against your ${side} benchmark (${typicalText(deal.resolved.inputs, side)} return). Matching it scores 50. This comparison has no effect on ranking, qualification or strategy.`;
}

/** A hint about the seller. Our own rule of thumb, never part of the math. */
export function negotiationHint(daysListed: number): string {
  if (daysListed >= 60) return "That is a long time, so there may be more room to negotiate.";
  if (daysListed >= 30) return "There may be some room to negotiate.";
  return "It is still fresh, so expect less room to negotiate.";
}

export const originalName: Record<ResolvedValue["originalSource"], string> = {
  listing: "Listing", settings: "Settings", default: "Default",
};

export interface Line {
  label: string;
  /** The assumption behind the amount. */
  basis: string;
  amount: number;
  /** The slider that changes it. */
  edit: HouseKey;
  adjusted: boolean;
}

function lineMaker(resolved: ResolvedInputs) {
  const { details } = resolved;
  const text = (key: HouseKey) => fieldText(HOUSE_FIELDS[key], details[key].value);
  const from = (key: HouseKey) => (details[key].source === "house" ? "Your estimate" : "From the listing");
  const line = (label: string, amount: number, edit: HouseKey, basis: string, alsoUses: HouseKey[] = []): Line => ({
    label, amount, edit, basis,
    adjusted: [edit, ...alsoUses].some((key) => details[key].source === "house"),
  });
  return { text, from, line };
}

function cashLines(deal: Deal, side: Side): Line[] {
  const result = deal.result[side];
  if (!result) return [];
  const { text, from, line } = lineMaker(deal.resolved);
  return [
    line("Assumed purchase price", result.price, "price", from("price")),
    line("Repairs", result.repairs, "repairs", from("repairs")),
    line("Buying costs", result.buyingCosts, "buyingRate", text("buyingRate")),
  ];
}

export function flipLines(deal: Deal): { top: Line; costs: Line[]; cash: Line[] } | null {
  const { flip } = deal.result;
  if (!flip) return null;
  const { text, from, line } = lineMaker(deal.resolved);
  const { price, taxRate, insurance, monthlyUtilities } = deal.resolved.inputs;
  const monthly = [
    `${formatMoney(((price ?? 0) * (taxRate ?? 0)) / 12)} tax`,
    `${formatMoney((insurance ?? 0) / 12)} insurance`,
    `${formatMoney(monthlyUtilities)} utilities`,
  ];
  return {
    top: line("Resale value", flip.resaleValue, "resaleValue", from("resaleValue")),
    costs: [line("Selling costs", flip.sellingCosts, "sellingRate", text("sellingRate"))],
    cash: [
      ...cashLines(deal, "flip"),
      line(
        "Holding costs", flip.holdingCosts, "holdingMonths",
        `${text("holdingMonths")}. Each month: ${joinWords(monthly)}`,
        ["taxRate", "insurance", "monthlyUtilities"],
      ),
    ],
  };
}

export function rentalLines(deal: Deal): { top: Line; costs: Line[]; cash: Line[] } | null {
  const { rental } = deal.result;
  if (!rental) return null;
  const { details } = deal.resolved;
  const { text, line } = lineMaker(deal.resolved);
  const insuranceFrom = {
    house: "Your estimate",
    settings: "From your settings",
    listing: "From the listing",
    default: `Average for ${geographyFor(deal.listing, "insurance")?.area ?? "the state"}`,
  }[details.insurance.source];
  return {
    top: line("Yearly rent", rental.grossRent, "monthlyRent", `12 months at ${formatMoney(details.monthlyRent.value)}`),
    costs: [
      line("Vacancy", rental.vacancy, "vacancyRate", text("vacancyRate")),
      line("Management", rental.management, "managementRate", text("managementRate")),
      line("Maintenance", rental.maintenance, "maintenanceRate", text("maintenanceRate")),
      line("Property tax", rental.propertyTax, "taxRate", text("taxRate")),
      line("Insurance", rental.insurance, "insurance", insuranceFrom),
    ],
    cash: cashLines(deal, "rental"),
  };
}
