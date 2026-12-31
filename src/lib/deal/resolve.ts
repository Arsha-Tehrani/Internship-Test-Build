import { SETTING_FIELDS, settingKeyFor } from "./defaults";
import { geographyFor, stateFor } from "./geography";
import { COST_KEYS, GLOBAL_KEYS, HOUSE_ESTIMATE_KEYS } from "./types";
import type {
  DealInputs, HouseChanges, HouseEstimateKey, HouseKey, Listing, ResolvedInputs, ResolvedValue, SettingKey, SettingsChanges,
} from "./types";

const LISTING_VALUES: Record<HouseEstimateKey, (listing: Listing) => number | null> = {
  price: (l) => l.listPrice,
  resaleValue: (l) => l.resaleValue,
  repairs: (l) => l.repairs,
  monthlyRent: (l) => l.monthlyRent,
};

/** Settings beats our default. */
export function resolveSetting(key: SettingKey, settings: SettingsChanges): { value: number; source: "settings" | "default" } {
  const changed = settings[key];
  return changed === undefined
    ? { value: SETTING_FIELDS[key].value, source: "default" }
    : { value: changed, source: "settings" };
}

/** A change on the house beats Settings, and Settings beats our default. */
export function resolveInputs(listing: Listing, settings: SettingsChanges, house: HouseChanges): ResolvedInputs {
  const details = {} as Record<HouseKey, ResolvedValue>;

  const add = (key: HouseKey, original: number | null, originalSource: ResolvedValue["originalSource"]) => {
    const changed = house[key];
    details[key] =
      changed === undefined
        ? { value: original, source: originalSource, original, originalSource }
        : { value: changed, source: "house", original, originalSource };
  };

  for (const key of HOUSE_ESTIMATE_KEYS) add(key, LISTING_VALUES[key](listing), "listing");
  const state = stateFor(listing) ?? "";
  for (const key of COST_KEYS) {
    if (key === "taxRate" || key === "insurance") {
      const settingKey = settingKeyFor(key, state);
      const changed = settingKey && settings[settingKey];
      if (changed != null) add(key, changed, "settings");
      else add(key, geographyFor(listing, key)?.value ?? null, "default");
    } else {
      const { value, source } = resolveSetting(key, settings);
      add(key, value, source);
    }
  }

  const inputs = {} as DealInputs;
  for (const key of [...HOUSE_ESTIMATE_KEYS, ...COST_KEYS]) inputs[key] = details[key].value;
  for (const key of GLOBAL_KEYS) inputs[key] = resolveSetting(key, settings).value;

  return { inputs, details, adjusted: Object.values(details).some((d) => d.source === "house") };
}
