import type { DealResult, Flag, Listing } from "./types";

export const FLIP_TOO_GOOD = 0.4;
export const RENTAL_TOO_GOOD = 0.11;
export const STALE_NEW_DAYS = 30;
export const MIN_SQFT_PER_BEDROOM = 300;

/** Things worth double-checking. A flag never changes the score. */
export function findFlags(listing: Listing, result: DealResult): Flag[] {
  const flags: Flag[] = [];
  const flipReturn = result.flip?.return ?? null;
  const rentalReturn = result.rental?.return ?? null;

  if (flipReturn !== null && flipReturn > FLIP_TOO_GOOD) {
    flags.push({
      id: "flip-too-good",
      title: "Flip looks too good",
      detail: "The flip return is over 40%. Check the resale value and the repairs.",
    });
  }
  if (rentalReturn !== null && rentalReturn > RENTAL_TOO_GOOD) {
    flags.push({
      id: "rental-too-good",
      title: "Rental looks too good",
      detail: "The rental return is over 11%. Check the rent.",
    });
  }
  if (listing.status === "New" && listing.daysListed >= STALE_NEW_DAYS) {
    flags.push({
      id: "stale-new",
      title: 'Not really "New"',
      detail: `Marked New but listed ${listing.daysListed} days ago. Check the status.`,
    });
  }
  if (listing.beds > 0 && listing.sqft / listing.beds < MIN_SQFT_PER_BEDROOM) {
    flags.push({
      id: "small-for-beds",
      title: "Small for its bedrooms",
      detail: `${Math.round(listing.sqft / listing.beds)} sqft per bedroom. Check the square feet and the bedroom count.`,
    });
  }
  if (listing.propertyType === "Duplex" && listing.baths < 2) {
    flags.push({
      id: "duplex-one-bath",
      title: "Duplex with one bath",
      detail: "Two homes usually need two baths. Check the bath count.",
    });
  }
  return flags;
}
