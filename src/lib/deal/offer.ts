import type { Deal, Side } from "./types";

export interface Offer {
  side: Side;
  /** The highest whole-dollar price that still reaches the minimum. 0 when no price does. */
  most: number;
  /** What the seller asks, from the listing. Not the price she may have typed in. */
  asking: number | null;
  /** How far the asking price has to drop. 0 when it doesn't. null without an asking price or without any price that works. */
  reduction: number | null;
  /** The same as a share of the asking price. */
  reductionRate: number | null;
}

/**
 * calculate.ts solves the return formula for the price. That is exact, because every cost that depends on the price is
 * a fixed share of it, and a higher price always lowers the return. Rounded down here, so paying
 * the amount shown never lands just under the minimum.
 */
export function maxOffer(deal: Deal, side: Side): Offer | null {
  const result = deal.result[side];
  if (!result || !Number.isFinite(result.maxOffer)) return null;
  // Division can put an exact dollar just below its integer (110000 / 1.1).
  const tolerance = 4 * Number.EPSILON * result.maxOffer;
  const most = Math.max(0, Math.floor(result.maxOffer + tolerance));
  const listed = deal.listing.listPrice;
  const asking = listed !== null && Number.isFinite(listed) && listed > 0 ? listed : null;
  const reduction = asking === null || most === 0 ? null : Math.max(0, asking - most);
  return { side, most, asking, reduction, reductionRate: asking === null || reduction === null ? null : reduction / asking };
}

/** Past this, "qualifies at a lower price" is wishful thinking and only adds noise to the list. */
export const NEAR_MISS = 0.1;

/** For a house below the minimum: the smallest discount that makes one of these options qualify, if it is a small one. */
export function nearMiss(deal: Deal, sides: readonly Side[]): (Offer & { reduction: number; reductionRate: number }) | null {
  const close = sides.flatMap((side) => {
    const offer = maxOffer(deal, side);
    if (!offer || offer.reduction === null || offer.reductionRate === null) return [];
    if (offer.reduction <= 0 || offer.reductionRate > NEAR_MISS) return [];
    return [{ ...offer, reduction: offer.reduction, reductionRate: offer.reductionRate }];
  });
  return close.sort((a, b) => a.reduction - b.reduction)[0] ?? null;
}
