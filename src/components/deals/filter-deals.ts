import {
  flagsFor, isAvailable, nearMiss, rankDeals, SIDES, topDeals, type Deal, type RankedDeal, type Side, type View,
} from "@/lib/deal";

/** null means "any". */
export interface Filters {
  /** "Dallas, TX", because a city name alone can exist in two states. */
  city: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  /** This many bedrooms or more. */
  minBeds: number | null;
  propertyType: string | null;
  /** The most cash she can put in, purchase, repairs and costs together. Not a price limit. */
  maxCash: number | null;
}

export const SORTS = ["price", "profit", "return", "cash", "days"] as const;
export type Sort = (typeof SORTS)[number];

/** Everything in the address of the Deals page, apart from an open preview. */
export interface ListState extends Filters {
  strategy: View["strategy"];
  /** null means by rank. */
  sort: Sort | null;
}

export const NO_FILTERS: Filters = { city: null, minPrice: null, maxPrice: null, minBeds: null, propertyType: null, maxCash: null };

const PARAMS: Record<keyof Filters, string> = {
  city: "city",
  minPrice: "min",
  maxPrice: "max",
  minBeds: "beds",
  propertyType: "type",
  maxCash: "cash",
};

const toNumber = (text: string | null) => (text !== null && /^\d{1,12}$/.test(text) ? Number(text) : null);

/** A flip profit is for a whole project and a rental profit is for one year, so in Both they can't share an order. */
export const canSort = (sort: Sort, strategy: View["strategy"]) => strategy !== "both" || (sort !== "profit" && sort !== "return");

export function readState(query: URLSearchParams): ListState {
  const text = (key: keyof Filters) => query.get(PARAMS[key]) || null;
  const strategy = SIDES.find((side) => side === query.get("strategy")) ?? "both";
  const sort = SORTS.find((name) => name === query.get("sort")) ?? null;
  return {
    city: text("city"),
    minPrice: toNumber(text("minPrice")),
    maxPrice: toNumber(text("maxPrice")),
    minBeds: toNumber(text("minBeds")),
    propertyType: text("propertyType"),
    maxCash: toNumber(text("maxCash")),
    strategy,
    sort: sort && canSort(sort, strategy) ? sort : null,
  };
}

/** The part after "?" in the address, or "" when everything is at its default. */
export function writeState(state: ListState): string {
  const query = new URLSearchParams();
  if (state.strategy !== "both") query.set("strategy", state.strategy);
  for (const key of Object.keys(PARAMS) as (keyof Filters)[]) {
    if (state[key] !== null) query.set(PARAMS[key], String(state[key]));
  }
  if (state.sort !== null) query.set("sort", state.sort);
  return query.toString();
}

export const countFilters = (filters: Filters) => (Object.keys(PARAMS) as (keyof Filters)[]).filter((key) => filters[key] !== null).length;

/** "$170,000" or "170k" to 170000. null when it is not an amount. */
export function readCash(text: string): number | null {
  const found = /^\$?(\d[\d,]*(?:\.\d+)?)(k?)$/i.exec(text.replace(/\s/g, ""));
  if (!found) return null;
  const amount = Math.round(Number(found[1].replaceAll(",", "")) * (found[2] ? 1000 : 1));
  return amount > 0 && amount < 1e12 ? amount : null;
}

export const cityOf = ({ listing }: Deal) => `${listing.city}, ${listing.state}`;

/** Everything but the cash limit, which rankDeals handles because it decides which option counts. */
function matches(deal: Deal, filters: Filters): boolean {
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
export function filterOptions(deals: readonly Deal[], chosen: Filters): FilterOptions {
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

const SORT_VALUE: Record<Sort, { of(deal: RankedDeal, side: Side | null): number | null; highFirst: boolean }> = {
  price: { of: (deal) => deal.resolved.inputs.price, highFirst: false },
  profit: { of: (deal, side) => (side ? (deal.result[side]?.profit ?? null) : null), highFirst: true },
  return: { of: (deal, side) => (side ? (deal.result[side]?.return ?? null) : null), highFirst: true },
  cash: { of: (deal, side) => (side ? (deal.result[side]?.cashIn ?? null) : null), highFirst: false },
  days: { of: (deal) => deal.listing.daysListed, highFirst: true },
};

/** Unknown values go last. Equal ones keep their rank order. */
export function sortDeals(deals: readonly RankedDeal[], sort: Sort | null): RankedDeal[] {
  if (sort === null) return [...deals];
  const { of, highFirst } = SORT_VALUE[sort];
  return [...deals].sort((a, b) => {
    const [x, y] = [of(a, a.side), of(b, b.side)];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return highFirst ? y - x : x - y;
  });
}

export interface DealGroups {
  /** How many houses match, featured ones included. */
  total: number;
  /** Up to three available houses that qualify. */
  picks: RankedDeal[];
  /** Fills up to three with the best available houses below the minimum. */
  closest: RankedDeal[];
  /** The rest that qualify. Nothing above is repeated here. */
  qualified: RankedDeal[];
  below: RankedDeal[];
  /** Can't be worked out. Last, with no rank. */
  unscored: RankedDeal[];
  /** How many available houses qualify, how many more would if they weren't pending, and how many available ones have a flag. */
  counts: { qualified: number; pendingQualified: number; toVerify: number };
  /** Where the featured ranks first skip a number because a pending match has it. */
  skipsPending: "picks" | "closest" | null;
}

/** Every match ends up in exactly one group. The rank is among all houses in this view, before the ordinary filters. */
export function groupDeals(deals: readonly Deal[], state: ListState): DealGroups {
  const found = rankDeals(deals, state).filter((deal) => matches(deal, state));
  const top = topDeals(found);
  const rest = sortDeals(found.filter((deal) => !top.includes(deal)), state.sort);
  const scored = rest.filter((deal) => deal.rank !== null);
  const picks = top.filter((deal) => deal.qualified);
  const closest = top.filter((deal) => !deal.qualified);
  const lastOf = (cards: RankedDeal[]) => cards.at(-1)?.rank ?? 0;
  const skipped = (from: number, to: number) => scored.some((deal) => !isAvailable(deal) && deal.rank! > from && deal.rank! < to);
  const available = found.filter(isAvailable);
  return {
    total: found.length,
    picks,
    closest,
    qualified: scored.filter((deal) => deal.qualified),
    below: scored.filter((deal) => !deal.qualified),
    unscored: rest.filter((deal) => deal.rank === null),
    counts: {
      qualified: available.filter((deal) => deal.qualified).length,
      pendingQualified: found.filter((deal) => deal.qualified && !isAvailable(deal)).length,
      toVerify: available.filter((deal) => flagsFor(deal, state.strategy).length > 0).length,
    },
    skipsPending: skipped(0, lastOf(picks)) ? "picks" : skipped(lastOf(picks), lastOf(closest)) ? "closest" : null,
  };
}

/** The small discount that would make a house qualify, using only the options this view allows. */
export function nearMissIn(deal: RankedDeal, strategy: View["strategy"]) {
  if (deal.qualified || deal.rank === null) return null;
  return nearMiss(deal, SIDES.filter((side) => (strategy === "both" || strategy === side) && !deal.overCash.includes(side)));
}
