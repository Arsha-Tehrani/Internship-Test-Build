import { calculateDeal } from "./calculate";
import { findFlags } from "./flags";
import { resolveInputs } from "./resolve";
import type { Deal, HouseChanges, Listing, RankedDeal, SettingsChanges } from "./types";

export const TOP_COUNT = 3;

export function evaluateListing(listing: Listing, settings: SettingsChanges = {}, house: HouseChanges = {}): Deal {
  const resolved = resolveInputs(listing, settings, house);
  const result = calculateDeal(resolved.inputs);
  return { listing, resolved, result, flags: findFlags(listing, result) };
}

/** Best house score first, using unrounded values. Houses that can't be scored go last with no rank. */
export function rankDeals(deals: readonly Deal[]): RankedDeal[] {
  const sorted = [...deals].sort((a, b) => {
    const byScore = (b.result.houseScore ?? -1) - (a.result.houseScore ?? -1);
    return byScore || a.listing.id.localeCompare(b.listing.id);
  });
  return sorted.map((deal, index) => ({ ...deal, rank: deal.result.houseScore === null ? null : index + 1 }));
}

/** Pending houses stay in the list but can't be a top pick. */
export function topDeals(ranked: readonly RankedDeal[], count = TOP_COUNT): RankedDeal[] {
  return ranked.filter((d) => d.listing.status !== "Pending" && d.rank !== null).slice(0, count);
}
