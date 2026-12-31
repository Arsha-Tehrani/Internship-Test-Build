import { formatPercent } from "./format";
import type { RankedDeal, Side } from "./types";

const finite = (n: number | null | undefined): n is number => n != null && Number.isFinite(n);

export function equityYield(profit: number | undefined, equity: number | null) {
  if (!finite(profit) || !finite(equity) || equity <= 0) return null;
  const rate = profit / equity;
  return finite(rate) ? rate : null;
}

/** "Flip preferred" reads as advice. The other answers already do. */
export const preferenceText = (label: string) => (label === "Flip" || label === "Rental" ? `${label} preferred` : label);

/** Compare annual uses of net sale proceeds only after checking the two minimums. */
export function recommend(deal: RankedDeal) {
  const { flip, rental } = deal.result;
  const { appreciation, alternativeReturn, tolerance } = deal.resolved.inputs;
  const equity = flip && finite(flip.resaleValue) && finite(flip.sellingCosts) && flip.sellingCosts >= 0
    ? flip.resaleValue - flip.sellingCosts : null;
  const realizableEquity = finite(equity) && equity > 0 ? equity : null;
  const yieldRate = equityYield(rental?.profit, realizableEquity);
  const hold = yieldRate !== null && finite(appreciation) ? yieldRate + appreciation : null;
  const holdReturn = finite(hold) ? hold : null;
  const alternative = finite(alternativeReturn) ? alternativeReturn : null;
  const gap = holdReturn !== null && alternative !== null ? holdReturn - alternative : null;
  const difference = finite(gap) ? gap : null;
  const answer = (label: string, reason: string) => ({
    label, reason, holdReturn, alternativeReturn: alternative, difference, realizableEquity,
  });
  const blocked = (side: Side) => deal.overCash.includes(side);
  const missing = (side: Side) => !finite(deal.result[side]?.return);
  const eligible = (side: Side) => !blocked(side) && !missing(side) && deal.result[side]?.qualified;
  const why = (side: Side) => {
    const name = side === "flip" ? "Flipping" : "Renting";
    if (blocked(side)) return `${name} exceeds your cash limit.`;
    return missing(side) ? `${name} needs more data.` : `${name} falls below your minimum.`;
  };
  if (deal.dataIssues.length > 0) {
    return answer("Verify data", `${deal.dataIssues.map(({ title, detail }) => `${title}. ${detail}`).join(" ")} It stays unranked until this is fixed.`);
  }
  const sell = eligible("flip");
  const rent = eligible("rental");
  if (!sell && !rent) {
    const reason = `${why("flip")} ${why("rental")}`;
    if (blocked("flip") && blocked("rental")) return answer("Over cash limit", reason);
    const unknown = (!blocked("flip") && missing("flip")) || (!blocked("rental") && missing("rental"));
    return answer(unknown ? "Needs data" : "Below minimum", reason);
  }
  if (!rent) return answer("Flip", `Flipping meets your minimum. ${why("rental")}`);
  if (!sell) return answer("Rental", `Renting meets your minimum. ${why("flip")}`);
  if (difference === null || !finite(tolerance) || tolerance < 0) {
    return answer("Comparison unavailable", "Both qualify. Check net sale proceeds, rental profit and investment assumptions.");
  }

  const reason = `Both qualify. Holding could return ${formatPercent(holdReturn)} annually versus ${formatPercent(alternative)} from reinvesting.`;
  // Subtraction can put a mathematical tie a few units of floating-point error outside the band.
  const rounding = 4 * Number.EPSILON * Math.max(1, Math.abs(difference), tolerance);
  if (Math.abs(difference) <= tolerance + rounding) {
    return answer("Both competitive", `${reason} The gap is within your tolerance of ${Number((tolerance * 100).toFixed(4))} percentage points.`);
  }
  return answer(difference > 0 ? "Rental" : "Flip", reason);
}
