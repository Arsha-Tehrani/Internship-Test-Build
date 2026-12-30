/** Shared types for the deal math. Rates are stored as fractions (0.05 = 5%). */

export const STATES = ["TX", "GA", "TN", "IN", "MO"] as const;
export type StateCode = (typeof STATES)[number];

export type ListingStatus = "Active" | "New" | "Pending";

export interface Listing {
  id: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  propertyType: string;
  beds: number;
  baths: number;
  sqft: number;
  yearBuilt: number;
  lotSqft: number;
  /** The four estimates can be missing in a feed. The math reports "Needs data" then. */
  listPrice: number | null;
  resaleValue: number | null;
  repairs: number | null;
  monthlyRent: number | null;
  daysListed: number;
  status: ListingStatus;
  source: string;
}

/** The four estimates that belong to one house. */
export const HOUSE_ESTIMATE_KEYS = ["price", "resaleValue", "repairs", "monthlyRent"] as const;
export type HouseEstimateKey = (typeof HOUSE_ESTIMATE_KEYS)[number];

/** Costs that come from Settings but can also be changed on one house. */
export const COST_KEYS = [
  "buyingRate",
  "sellingRate",
  "holdingMonths",
  "monthlyUtilities",
  "taxRate",
  "insurance",
  "vacancyRate",
  "managementRate",
  "maintenanceRate",
] as const;
export type CostKey = (typeof COST_KEYS)[number];

/** Settings that are the same for every house and can't be changed on one house. */
export const GLOBAL_KEYS = ["flipTarget", "rentalTarget", "k", "flipTypical", "rentalTypical"] as const;
export type GlobalKey = (typeof GLOBAL_KEYS)[number];

export type StateCostKey = "taxRate" | "insurance";
export type SharedCostKey = Exclude<CostKey, StateCostKey>;

/** Tax and insurance are set per state, e.g. "taxRate.TX". */
export type SettingKey = GlobalKey | SharedCostKey | `${StateCostKey}.${StateCode}`;
export type HouseKey = HouseEstimateKey | CostKey;

/** Only what Maya changed. A missing key means "not changed", so a reset is a delete. */
export type SettingsChanges = Partial<Record<SettingKey, number>>;
export type HouseChanges = Partial<Record<HouseKey, number>>;

/** Every value the math uses for one house. null means missing or invalid. */
export type DealInputs = Record<HouseKey | GlobalKey, number | null>;

export type ValueSource = "listing" | "default" | "settings" | "house";

export interface ResolvedValue {
  value: number | null;
  source: ValueSource;
  /** What the value goes back to when the change on this house is reset. */
  original: number | null;
  originalSource: Exclude<ValueSource, "house">;
}

export interface ResolvedInputs {
  inputs: DealInputs;
  details: Record<HouseKey, ResolvedValue>;
  /** True when anything was changed on this house. */
  adjusted: boolean;
}

export interface FlipResult {
  resaleValue: number;
  sellingCosts: number;
  price: number;
  repairs: number;
  buyingCosts: number;
  holdingCosts: number;
  cashIn: number;
  profit: number;
  /** null when cash in is 0 or less. */
  return: number | null;
  score: number | null;
  marketScore: number | null;
  /** Most she can pay and still reach the flip target. Never below 0. */
  maxOffer: number;
}

export interface RentalResult {
  grossRent: number;
  vacancy: number;
  management: number;
  maintenance: number;
  propertyTax: number;
  insurance: number;
  profit: number;
  price: number;
  repairs: number;
  buyingCosts: number;
  cashIn: number;
  return: number | null;
  score: number | null;
  marketScore: number | null;
  breakEvenYears: number | null;
  maxOffer: number;
}

export type DealLabel = "both" | "flip" | "rental" | "neither" | "needs-data";
export type FlagId = "flip-too-good" | "rental-too-good" | "stale-new" | "small-for-beds" | "duplex-one-bath";

export interface Flag {
  id: FlagId;
  title: string;
  /** What looks odd and which input to check. */
  detail: string;
}

export interface DealResult {
  /** null means "Needs data". */
  flip: FlipResult | null;
  rental: RentalResult | null;
  /** null when neither side can be scored. */
  houseScore: number | null;
  stronger: "flip" | "rental" | null;
  label: DealLabel;
  /** Decided by the higher of the two scores, never by the house score. */
  meetsATarget: boolean;
  yearsToEqualFlip: number | null;
}

/** A listing with everything worked out, before ranking. */
export interface Deal {
  listing: Listing;
  resolved: ResolvedInputs;
  result: DealResult;
  flags: Flag[];
}

export interface RankedDeal extends Deal {
  /** Position among all houses by house score. null when it can't be scored. */
  rank: number | null;
}
