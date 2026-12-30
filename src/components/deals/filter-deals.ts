import { topDeals, type RankedDeal } from "@/lib/deal";

/** null means "any". */
export interface Filters {
  /** "Dallas, TX", because a city name alone can exist in two states. */
  city: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  /** This many bedrooms or more. */
  minBeds: number | null;
  propertyType: string | null;
}

const PARAMS: Record<keyof Filters, string> = {
  city: "city",
  minPrice: "min",
  maxPrice: "max",
  minBeds: "beds",
  propertyType: "type",
};

const toNumber = (text: string | null) => (text !== null && /^\d+$/.test(text) ? Number(text) : null);

export function readFilters(query: URLSearchParams): Filters {
  const text = (key: keyof Filters) => query.get(PARAMS[key]) || null;
  return {
    city: text("city"),
    minPrice: toNumber(text("minPrice")),
    maxPrice: toNumber(text("maxPrice")),
    minBeds: toNumber(text("minBeds")),
    propertyType: text("propertyType"),
  };
}

/** The part after "?" in the address, or "" when nothing is filtered. */
export function writeFilters(filters: Filters): string {
  const query = new URLSearchParams();
  for (const key of Object.keys(PARAMS) as (keyof Filters)[]) {
    if (filters[key] !== null) query.set(PARAMS[key], String(filters[key]));
  }
  return query.toString();
}

export const countFilters = (filters: Filters) => Object.values(filters).filter((value) => value !== null).length;

export const cityOf = ({ listing }: RankedDeal) => `${listing.city}, ${listing.state}`;

function matches(deal: RankedDeal, filters: Filters): boolean {
  const { price } = deal.resolved.inputs;
  if (filters.city !== null && cityOf(deal) !== filters.city) return false;
  // A house with no price can't be inside a price range.
  if (filters.minPrice !== null && (price === null || price < filters.minPrice)) return false;
  if (filters.maxPrice !== null && (price === null || price > filters.maxPrice)) return false;
  if (filters.minBeds !== null && deal.listing.beds < filters.minBeds) return false;
  return filters.propertyType === null || deal.listing.propertyType === filters.propertyType;
}

export interface FilterOptions {
  cities: string[];
  prices: number[];
  beds: number[];
  propertyTypes: string[];
}

const PRICE_STEPS = [25_000, 50_000, 100_000, 250_000, 500_000];

/** Round prices that split the houses, about ten at most. */
function pricePoints(prices: number[]): number[] {
  if (prices.length === 0) return [];
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const step = PRICE_STEPS.find((s) => (high - low) / s <= 10) ?? 1_000_000;
  const points: number[] = [];
  for (let at = (Math.floor(low / step) + 1) * step; at < high; at += step) points.push(at);
  return points;
}

/** Choices come from the houses. A choice already made always stays in its list. */
export function filterOptions(deals: readonly RankedDeal[], chosen: Filters): FilterOptions {
  const unique = <T extends string | number>(values: (T | null)[]) =>
    [...new Set(values.filter((value) => value !== null))].sort((a, b) =>
      typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b)),
    );
  const prices = deals.map((d) => d.resolved.inputs.price).filter((price) => price !== null);
  return {
    cities: unique([...deals.map(cityOf), chosen.city]),
    prices: unique([...pricePoints(prices), chosen.minPrice, chosen.maxPrice]),
    beds: unique([...deals.map((d) => d.listing.beds), chosen.minBeds]),
    propertyTypes: unique([...deals.map((d) => d.listing.propertyType), chosen.propertyType]),
  };
}

export interface DealGroups {
  /** How many houses match, pinned ones included. */
  total: number;
  /** The best available matches. Not repeated in the groups below. */
  top: RankedDeal[];
  /** Above the line: flip or rental reaches its target. */
  meets: RankedDeal[];
  /** Below the line. */
  below: RankedDeal[];
  /** Neither side can be worked out. Last, with no rank. */
  unscored: RankedDeal[];
  /** True when some matching house that isn't pending meets a target. */
  availableMeets: boolean;
  /** True when a pending match ranks above a pinned house, so the pinned ranks skip a number. */
  skipsPending: boolean;
}

/** `deals` must already be ranked. Every match ends up in exactly one group, in rank order. */
export function groupDeals(deals: readonly RankedDeal[], filters: Filters): DealGroups {
  const found = deals.filter((deal) => matches(deal, filters));
  const top = topDeals(found);
  const rest = found.filter((deal) => !top.includes(deal));
  const scored = rest.filter((deal) => deal.rank !== null);
  const lastTopRank = top.at(-1)?.rank ?? 0;
  return {
    total: found.length,
    top,
    meets: scored.filter((deal) => deal.result.meetsATarget),
    below: scored.filter((deal) => !deal.result.meetsATarget),
    unscored: rest.filter((deal) => deal.rank === null),
    availableMeets: found.some((deal) => deal.listing.status !== "Pending" && deal.result.meetsATarget),
    skipsPending: scored.some((deal) => deal.listing.status === "Pending" && (deal.rank ?? 0) < lastTopRank),
  };
}
