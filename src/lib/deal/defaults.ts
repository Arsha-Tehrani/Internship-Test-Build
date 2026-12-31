import { P_FLIP, P_RENTAL } from "./score";
import { STATES } from "./types";
import type {
  CostKey, GlobalKey, HouseEstimateKey, HouseKey, SettingKey, SharedCostKey, StateCode, StateCostKey,
} from "./types";

export type Unit = "percent" | "money" | "months" | "number";

export interface Source {
  name: string;
  url: string;
}

export interface Field {
  label: string;
  /** One plain sentence about what it is. */
  help: string;
  unit: Unit;
  /** Said after the value, e.g. "of rent". */
  per?: string;
  /** Hard limits for typing and saving. Stored form, so 0.05 for 5%. */
  min: number;
  max: number;
  step: number;
}

export interface SettingField extends Field {
  value: number;
  /** Empty means "Our assumption". */
  sources: Source[];
  note?: string;
}

const SOURCES = {
  lodestar: { name: "LodeStar closing cost data", url: "https://themortgagereports.com/137639/closing-costs-by-state" },
  clever: { name: "Average agent commission", url: "https://listwithclever.com/research/how-much-does-it-cost-to-sell-a-house/" },
  bankrate: { name: "Average seller closing costs", url: "https://www.bankrate.com/mortgages/closing-costs-for-sellers" },
  attom: { name: "ATTOM flipping report, Q3 2026", url: "https://www.attomdata.com/news/market-trends/flipping/q3-2026-home-flipping-report/" },
  fred: { name: "National vacancy rate, Q3 2026", url: "https://fred.stlouisfed.org/graph/?g=1slOZ" },
  baselane: { name: "Average management fee", url: "https://www.baselane.com/resources/property-management-fee-statistics" },
  landlordStudio: { name: "2026 landlord study", url: "https://www.landlordstudio.com/blog/rental-property-maintenance-costs-by-state" },
  capRate: { name: "Average cap rate, Q3 2026", url: "https://www.credaily.com/briefs/single-family-rental-cap-rates-hit-7-4-as-rents-pick-up/" },
  redfin: { name: "Property tax rate by state", url: "https://www.redfin.com/blog/property-taxes-by-state/" },
  insurance: { name: "Home insurance by state", url: "https://www.insurance.com/home-and-renters-insurance/states-where-home-insurance-got-cheaper/" },
  insuranceMO: { name: "Home insurance by state", url: "https://www.insurance.com/home-and-renters-insurance/home-insurance-unaffordable-states/" },
} satisfies Record<string, Source>;

export const STATE_NAMES: Record<StateCode, string> = {
  TX: "Texas", GA: "Georgia", TN: "Tennessee", IN: "Indiana", MO: "Missouri",
};

const GLOBAL_FIELDS: Record<GlobalKey, SettingField> = {
  appreciation: {
    label: "Expected annual appreciation", help: "Modeled yearly change in property value. A negative value assumes prices fall.",
    unit: "percent", min: -1, max: 1, step: 0.005, value: 0.03, sources: [],
  },
  alternativeReturn: {
    label: "Alternative annual reinvestment return", help: "What you expect to earn each year by investing the net sale proceeds elsewhere.",
    unit: "percent", min: 0, max: 1, step: 0.005, value: 0.10, sources: [],
  },
  tolerance: {
    label: "Strategy decision tolerance", help: "When the annual returns differ by this many percentage points or less, both are competitive.",
    unit: "percent", min: 0, max: 1, step: 0.005, value: 0.02, sources: [],
  },
  flipTarget: {
    label: "Minimum flip ROI", help: "The lowest return you accept from a flip, for the whole project.",
    unit: "percent", min: 0.01, max: 1, step: 0.005, value: 0.1, sources: [],
  },
  rentalTarget: {
    label: "Minimum annual rental return", help: "The lowest return you accept from a rental, each year.",
    unit: "percent", min: 0.01, max: 0.5, step: 0.0025, value: 0.08, sources: [],
  },
  k: {
    label: "How much a backup plan matters",
    help: "0 ignores the weaker option. Higher gives more credit to a house that works both ways.",
    unit: "number", min: 0, max: 1, step: 0.05, value: 0.3, sources: [],
  },
  flipTypical: {
    label: "Typical flip return", help: "Used only for the market score. It never changes the ranking.",
    unit: "percent", min: 0.01, max: 1, step: 0.005, value: 0.05, sources: [],
  },
  rentalTypical: {
    label: "Typical rental return", help: "Used only for the market score. It never changes the ranking.",
    unit: "percent", min: 0.01, max: 0.5, step: 0.001, value: 0.074, sources: [SOURCES.capRate],
  },
  flipWarning: {
    label: "Flip warning level", help: "A flip return above this gets a flag to double-check it. It never changes the ranking.",
    unit: "percent", min: 0.01, max: 5, step: 0.01, value: 0.4, sources: [],
  },
  rentalWarning: {
    label: "Rental warning level", help: "A rental return above this gets a flag to double-check it. It never changes the ranking.",
    unit: "percent", min: 0.01, max: 2, step: 0.005, value: 0.11, sources: [],
  },
  // Too low and every house scores about 50. Too high and good houses all reach 100 and tie. The limits stay clear of both.
  flipCurve: {
    label: "Flip sensitivity", help: "How fast the flip score moves away from 50 as the return moves away from your minimum. Higher is steeper.",
    unit: "number", min: 0.25, max: 2, step: 0.01, value: P_FLIP, sources: [],
    note: "Flip returns vary a lot from house to house, so ours climbs slowly and leaves room to tell a good flip from a great one.",
  },
  rentalCurve: {
    label: "Rental sensitivity", help: "How fast the rental score moves away from 50 as the return moves away from your minimum. Higher is steeper.",
    unit: "number", min: 1, max: 6, step: 0.1, value: P_RENTAL, sources: [],
    note: "Rental returns sit close together, so in ours a small difference moves the score a lot.",
  },
};

const SHARED_COST_FIELDS: Record<SharedCostKey, SettingField> = {
  buyingRate: {
    label: "Buying costs", help: "Closing costs, inspection and extras when you buy.",
    unit: "percent", per: "of price", min: 0, max: 0.2, step: 0.001, value: 0.015, sources: [SOURCES.lodestar],
    note: "The data averages about 1% before lender fees. We rounded up for inspection and extras.",
  },
  sellingRate: {
    label: "Selling costs", help: "Agent commission and closing costs when you sell.",
    unit: "percent", per: "of resale value", min: 0, max: 0.2, step: 0.001, value: 0.075,
    sources: [SOURCES.clever, SOURCES.bankrate],
    note: "5.46% commission plus 1.81% closing costs, rounded up.",
  },
  holdingMonths: {
    label: "Holding time", help: "Months from buying to selling a flip.",
    unit: "months", min: 0, max: 36, step: 0.5, value: 5, sources: [SOURCES.attom],
    note: "The average flip takes 151 days.",
  },
  monthlyUtilities: {
    label: "Utilities while holding", help: "Power, water and gas while you own a flip.",
    unit: "money", per: "a month", min: 0, max: 5000, step: 10, value: 250, sources: [],
  },
  vacancyRate: {
    label: "Vacancy", help: "Rent you lose while the house sits empty between tenants.",
    unit: "percent", per: "of rent", min: 0, max: 1, step: 0.001, value: 0.076, sources: [SOURCES.fred],
  },
  managementRate: {
    label: "Management", help: "What a property manager charges to run the rental.",
    unit: "percent", per: "of collected rent", min: 0, max: 1, step: 0.001, value: 0.085, sources: [SOURCES.baselane],
  },
  maintenanceRate: {
    label: "Maintenance", help: "Ongoing fixes while it is rented.",
    unit: "percent", per: "of rent", min: 0, max: 1, step: 0.005, value: 0.12, sources: [SOURCES.landlordStudio],
    note: "About 11.4% of rent in the study ($2,495 of $21,898), rounded up.",
  },
};

const STATE_COST_FIELDS: Record<StateCostKey, Field> = {
  taxRate: {
    label: "Property tax", help: "Yearly property tax, applied to the purchase price.",
    unit: "percent", per: "of price a year", min: 0, max: 0.1, step: 0.0005,
  },
  insurance: {
    label: "Insurance", help: "Yearly home insurance.",
    unit: "money", per: "a year", min: 0, max: 50_000, step: 50,
  },
};

const STATE_DEFAULTS: Record<StateCode, Record<StateCostKey, number>> = {
  TX: { taxRate: 0.014, insurance: 4582 },
  GA: { taxRate: 0.0079, insurance: 2301 },
  TN: { taxRate: 0.0049, insurance: 3198 },
  IN: { taxRate: 0.0076, insurance: 2869 },
  MO: { taxRate: 0.0089, insurance: 3783 },
};

function stateField(key: StateCostKey, state: StateCode): SettingField {
  const source = key === "taxRate" ? SOURCES.redfin : state === "MO" ? SOURCES.insuranceMO : SOURCES.insurance;
  return {
    ...STATE_COST_FIELDS[key],
    label: `${STATE_COST_FIELDS[key].label}, ${STATE_NAMES[state]}`,
    value: STATE_DEFAULTS[state][key],
    sources: [source],
  };
}

const STATE_FIELDS = Object.fromEntries(
  STATES.flatMap((state) => [
    [`taxRate.${state}`, stateField("taxRate", state)],
    [`insurance.${state}`, stateField("insurance", state)],
  ]),
) as Record<`${StateCostKey}.${StateCode}`, SettingField>;

/** Every value on the Settings page, with its default and where it came from. */
export const SETTING_FIELDS: Record<SettingKey, SettingField> = {
  ...GLOBAL_FIELDS, ...SHARED_COST_FIELDS, ...STATE_FIELDS,
};
export const SETTING_KEYS = Object.keys(SETTING_FIELDS) as SettingKey[];

const HOUSE_ESTIMATE_FIELDS: Record<HouseEstimateKey, Field> = {
  price: {
    label: "Assumed purchase price", help: "What you would pay for the house.",
    unit: "money", min: 1000, max: 5_000_000, step: 1000,
  },
  resaleValue: {
    label: "Resale value", help: "What it could sell for after repairs.",
    unit: "money", min: 1000, max: 5_000_000, step: 1000,
  },
  repairs: {
    label: "Repairs", help: "What it costs to fix up.",
    unit: "money", min: 0, max: 2_000_000, step: 500,
  },
  monthlyRent: {
    label: "Rent", help: "What a tenant would pay each month.",
    unit: "money", per: "a month", min: 0, max: 50_000, step: 10,
  },
};

/** Every value that can be changed on one house. */
export const HOUSE_FIELDS: Record<HouseKey, Field> = {
  ...HOUSE_ESTIMATE_FIELDS, ...SHARED_COST_FIELDS, ...STATE_COST_FIELDS,
};
export const HOUSE_KEYS = Object.keys(HOUSE_FIELDS) as HouseKey[];

const isState = (state: string): state is StateCode => (STATES as readonly string[]).includes(state);

/** The Settings value behind a cost on a house. null when we have no figures for its state. */
export function settingKeyFor(cost: CostKey, state: string): SettingKey | null {
  if (cost !== "taxRate" && cost !== "insurance") return cost;
  return isState(state) ? `${cost}.${state}` : null;
}

/**
 * A slider covering the full allowed range would be too coarse to use on a phone,
 * so it runs from 0 (or the minimum) to about twice the original value.
 * The text box still accepts anything within min and max.
 */
export function sliderRange(field: Field, original: number | null, current: number | null): { min: number; max: number } {
  const wanted = Math.max((original ?? 0) * 2, field.step * 20);
  const rounded = Math.ceil(wanted / field.step) * field.step;
  return { min: field.min, max: Math.min(field.max, Math.max(rounded, current ?? 0)) };
}
