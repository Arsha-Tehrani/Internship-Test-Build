import { SETTING_FIELDS } from "./defaults";
import { formatPercent } from "./format";
import type { DealResult, Flag, Listing, Side } from "./types";

export const STALE_NEW_DAYS = 30;
export const MIN_SQFT_PER_BEDROOM = 300;

const DEFAULT_LIMITS: Record<Side, number> = { flip: SETTING_FIELDS.flipWarning.value, rental: SETTING_FIELDS.rentalWarning.value };

/** "40%", or "12.5%" when it isn't a whole number. */
const limitText = (limit: number) => formatPercent(limit, Number.isInteger(Number((limit * 100).toFixed(6))) ? 0 : 1);

/** Things worth double-checking. A flag never changes a return, a score, the ranking or what qualifies. */
export function findFlags(listing: Listing, result: DealResult, limits: Record<Side, number> = DEFAULT_LIMITS): Flag[] {
  const flags: Flag[] = [];
  const flipReturn = result.flip?.return ?? null;
  const rentalReturn = result.rental?.return ?? null;

  if (flipReturn !== null && flipReturn > limits.flip) {
    flags.push({
      id: "flip-too-good", side: "flip",
      title: "Unusually high flip return",
      detail: `${formatPercent(flipReturn)} is over your ${limitText(limits.flip)} warning level. Check the resale value and the repairs.`,
    });
  }
  if (rentalReturn !== null && rentalReturn > limits.rental) {
    flags.push({
      id: "rental-too-good", side: "rental",
      title: "Unusually high rental return",
      detail: `${formatPercent(rentalReturn)} a year is over your ${limitText(limits.rental)} warning level. Check the rent.`,
    });
  }
  if (listing.status === "New" && listing.daysListed >= STALE_NEW_DAYS) {
    flags.push({
      id: "stale-new", side: null,
      title: "Listing status doesn't add up",
      detail: `Marked New after ${listing.daysListed} days listed. Check the status.`,
    });
  }
  if (listing.beds > 0 && listing.sqft / listing.beds < MIN_SQFT_PER_BEDROOM) {
    flags.push({
      id: "small-for-beds", side: null,
      title: "Small for its bedrooms",
      detail: `${Math.round(listing.sqft / listing.beds)} sqft per bedroom. Check the square feet and the bedroom count.`,
    });
  }
  if (listing.propertyType === "Duplex" && listing.baths < 2) {
    flags.push({
      id: "duplex-one-bath", side: null,
      title: "Duplex with one bath",
      detail: "Two homes usually need two baths. Check the bath count.",
    });
  }
  return flags;
}
