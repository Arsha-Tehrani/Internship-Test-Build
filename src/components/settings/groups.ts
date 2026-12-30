import { STATES, type SettingKey, type SettingsChanges, type StateCode } from "@/lib/deal";

export const TARGET_KEYS = ["flipTarget", "rentalTarget", "k"] as const satisfies readonly SettingKey[];

export const COST_GROUPS = [
  { title: "Buying, fixing and selling", keys: ["buyingRate", "sellingRate", "holdingMonths", "monthlyUtilities"] },
  { title: "Renting out", keys: ["vacancyRate", "managementRate", "maintenanceRate"] },
] as const satisfies readonly { title: string; keys: readonly SettingKey[] }[];

export const TYPICAL_KEYS = ["flipTypical", "rentalTypical"] as const satisfies readonly SettingKey[];

export const stateKeys = (state: StateCode): SettingKey[] => [`taxRate.${state}`, `insurance.${state}`];

/** Every setting this page shows, in order. */
export const SHOWN_KEYS: SettingKey[] = [
  ...TARGET_KEYS,
  ...COST_GROUPS.flatMap((group) => group.keys),
  ...STATES.flatMap(stateKeys),
  ...TYPICAL_KEYS,
];

export const countChanged = (settings: SettingsChanges, keys: readonly SettingKey[] = SHOWN_KEYS) =>
  keys.filter((key) => settings[key] !== undefined).length;
