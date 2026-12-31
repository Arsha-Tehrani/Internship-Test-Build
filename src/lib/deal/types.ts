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

/** The two ways to make money on a house. */
export type Side = "flip" | "rental";

/** Settings that are the same for every house and can't be changed on one house. */
export const GLOBAL_KEYS = [
  "flipTarget", "rentalTarget", "k", "flipTypical", "rentalTypical", "flipWarning", "rentalWarning",
  "flipCurve", "rentalCurve", "appreciation", "alternativeReturn", "tolerance",
] as const;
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
  /** The return reaches her minimum. Decided by the return itself, never by a score. */
  qualified: boolean;
  baseScore: number | null;
  stressReturn: number | null;
  stressScore: number | null;
  /** Weighted base and downside score for ranking. */
  score: number | null;
  marketScore: number | null;
  /** Most she can pay and still reach the flip minimum. Never below 0. */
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
  qualified: boolean;
  baseScore: number | null;
  stressReturn: number | null;
  stressScore: number | null;
  /** Weighted base and downside score for ranking. */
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
  /** Set when the flag is only about one of the two options. */
  side: Side | null;
}

/** Something missing or impossible in the listing. It keeps the house unranked until it is fixed. */
export interface DataIssue {
  title: string;
  detail: string;
  /** The values she can enter on the house to fix it. Empty when only the listing source can. */
  keys: HouseKey[];
}

export interface DealResult {
  /** null means "Needs data". */
  flip: FlipResult | null;
  rental: RentalResult | null;
  /** null when neither side can be scored. */
  houseScore: number | null;
  stronger: Side | null;
  label: DealLabel;
  /** Flip or rental reaches its minimum. Never decided by the house score. */
  meetsATarget: boolean;
  yearsToEqualFlip: number | null;
}

/** A listing with everything worked out, before ranking. */
export interface Deal {
  listing: Listing;
  resolved: ResolvedInputs;
  result: DealResult;
  flags: Flag[];
  dataIssues: DataIssue[];
}

/** Which options count, and how much cash she has. */
export interface View {
  strategy: "both" | Side;
  /** null means no limit. */
  maxCash: number | null;
}

/** A house as it looks in one view. */
export interface RankedDeal extends Deal {
  /** Position in this view. Houses that qualify come first. null when it can't be scored. */
  rank: number | null;
  /** The score this view ranks by: the house score, or the flip or rental score. */
  score: number | null;
  /** The option to show for this house: the better one she can use. null when there is none. */
  side: Side | null;
  /** True when `side` beat another option she could also use. */
  stronger: boolean;
  /** An option she can use reaches its minimum. */
  qualified: boolean;
  /** Options that need more cash than she has. */
  overCash: Side[];
}
