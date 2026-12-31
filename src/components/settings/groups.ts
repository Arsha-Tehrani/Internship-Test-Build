import { STATES, type SettingKey, type SettingsChanges, type StateCode } from "@/lib/deal";

export const TARGET_KEYS = ["flipTarget", "rentalTarget"] as const satisfies readonly SettingKey[];

export const COST_GROUPS = [
  { title: "Buying and selling costs", keys: ["buyingRate", "sellingRate"] },
  { title: "Renovation and holding", keys: ["holdingMonths", "monthlyUtilities"] },
  { title: "Rental expenses", keys: ["vacancyRate", "managementRate", "maintenanceRate"] },
] as const satisfies readonly { title: string; keys: readonly SettingKey[] }[];

export const RECOMMENDATION_KEYS = ["appreciation", "alternativeReturn", "tolerance"] as const satisfies readonly SettingKey[];
export const WARNING_KEYS = ["flipWarning", "rentalWarning"] as const satisfies readonly SettingKey[];
export const TYPICAL_KEYS = ["flipTypical", "rentalTypical"] as const satisfies readonly SettingKey[];
/** Locked until she says yes to unlocking them. */
export const CURVE_KEYS = ["flipCurve", "rentalCurve"] as const satisfies readonly SettingKey[];
export const SCORING_KEYS = ["k"] as const satisfies readonly SettingKey[];

export const stateKeys = (state: StateCode): SettingKey[] => [`taxRate.${state}`, `insurance.${state}`];
export const STATE_KEYS: SettingKey[] = STATES.flatMap(stateKeys);

/** Every setting this page shows, in order. */
export const SHOWN_KEYS: SettingKey[] = [
  ...TARGET_KEYS,
  ...COST_GROUPS.flatMap((group) => group.keys),
  ...STATE_KEYS,
  ...RECOMMENDATION_KEYS,
  ...WARNING_KEYS,
  ...TYPICAL_KEYS,
  ...CURVE_KEYS,
  ...SCORING_KEYS,
];

export const countChanged = (settings: SettingsChanges, keys: readonly SettingKey[] = SHOWN_KEYS) =>
  keys.filter((key) => settings[key] !== undefined).length;
