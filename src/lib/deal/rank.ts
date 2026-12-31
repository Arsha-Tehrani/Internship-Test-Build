import { calculateDeal } from "./calculate";
import { findDataIssues } from "./data-issues";
import { findFlags } from "./flags";
import { resolveInputs, resolveSetting } from "./resolve";
import { combineScores } from "./score";
import type { Deal, HouseChanges, Listing, RankedDeal, SettingsChanges, Side, View } from "./types";

export const TOP_COUNT = 3;
export const SIDES = ["flip", "rental"] as const satisfies readonly Side[];

/** Both options, no cash limit. What every page uses unless she chose something else on Deals. */
export const FULL_VIEW: View = { strategy: "both", maxCash: null };

export function evaluateListing(listing: Listing, settings: SettingsChanges = {}, house: HouseChanges = {}): Deal {
  const resolved = resolveInputs(listing, settings, house);
  const dataIssues = findDataIssues(listing, resolved);
  const calculated = calculateDeal(resolved.inputs);
  // The figures that can be worked out stay visible, but nothing is claimed about a house with bad data.
  const result = dataIssues.length === 0 ? calculated : { ...calculated, houseScore: null, label: "needs-data" as const, meetsATarget: false };
  const limits = { flip: resolveSetting("flipWarning", settings).value, rental: resolveSetting("rentalWarning", settings).value };
  return { listing, resolved, result, flags: findFlags(listing, result, limits), dataIssues };
}

/** Compared in whole dollars, so a house shown as needing $154,660 fits a limit of $154,660. */
export const fitsCash = (cashIn: number, maxCash: number | null) => maxCash === null || Math.round(cashIn) <= maxCash;

/** Looks at one house using only the options she asked for and can pay for. */
function judge(deal: Deal, { strategy, maxCash }: View): Omit<RankedDeal, "rank"> {
  const { result, resolved } = deal;
  const known = SIDES.flatMap((side) => {
    const found = result[side];
    if ((strategy !== "both" && strategy !== side) || found === null || found.score === null || found.return === null) return [];
    return [{ side, score: found.score, rate: found.return, qualified: found.qualified, fits: fitsCash(found.cashIn, maxCash) }];
  });
  // Both scores can be 0. Then the smaller loss is the one to show.
  const usable = known.filter((option) => option.fits).sort((a, b) => b.score - a.score || b.rate - a.rate);
  const [best, backup] = usable;
  const { k } = resolved.inputs;

  let score: number | null = null;
  const trusted = deal.dataIssues.length === 0;
  if (!trusted) score = null;
  else if (best && strategy !== "both") score = best.score;
  else if (best && k !== null && Number.isFinite(k)) score = combineScores(best.score, backup?.score ?? 0, k);

  return {
    ...deal,
    score,
    side: best?.side ?? null,
    stronger: backup !== undefined && best.score > backup.score,
    qualified: trusted && usable.some((option) => option.qualified),
    overCash: SIDES.filter((side) => {
      const option = result[side];
      return option !== null && !fitsCash(option.cashIn, maxCash);
    }),
  };
}

/**
 * Houses that qualify first, then the best score, using unrounded values. Equal scores go by id, so the order never
 * jumps around. Houses that can't be scored, or have missing or impossible data, go last with no rank. With a cash limit, a house with no option
 * she can pay for is left out, and so is one where the cash needed is not known.
 */
export function rankDeals(deals: readonly Deal[], view: View = FULL_VIEW): RankedDeal[] {
  let availableRank = 0;
  return deals
    .map((deal) => judge(deal, view))
    .filter((deal) => view.maxCash === null || deal.side !== null)
    .sort((a, b) =>
      Number(b.qualified) - Number(a.qualified) || (b.score ?? -1) - (a.score ?? -1) || a.listing.id.localeCompare(b.listing.id))
    .map((deal) => ({ ...deal, rank: deal.score === null || !isAvailable(deal) ? null : ++availableRank }));
}

/** Pending houses stay in the list but can't be a top pick. */
export const isAvailable = (deal: Deal) => deal.listing.status !== "Pending";

/** The best available houses. The ranking already puts every house that qualifies ahead of the rest. */
export function topDeals(ranked: readonly RankedDeal[], count = TOP_COUNT): RankedDeal[] {
  return ranked.filter((d) => isAvailable(d) && d.rank !== null).slice(0, count);
}

/** The flags that matter in a view. A warning about the rental return is noise when she only looks at flips. */
export const flagsFor = (deal: Deal, strategy: View["strategy"]) =>
  deal.flags.filter((flag) => flag.side === null || strategy === "both" || flag.side === strategy);
