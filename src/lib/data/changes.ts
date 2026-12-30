import { z } from "zod";
import {
  HOUSE_FIELDS, SETTING_FIELDS,
  type Field, type HouseChanges, type HouseKey, type SettingKey, type SettingsChanges,
} from "@/lib/deal";

type Changes<K extends string> = Partial<Record<K, number>>;

// 2020. Catches seconds sent instead of milliseconds.
const EARLIEST_EDIT = Date.UTC(2020, 0, 1);

/** `changes` allows known keys only. Anything else next to it, such as a visitor id, is ignored. */
function saveSchema<K extends string>(fields: Record<K, Field>) {
  const shape = Object.fromEntries(
    Object.entries<Field>(fields).map(([key, { min, max }]) => [key, z.number().min(min).max(max).optional()]),
  ) as Record<K, z.ZodOptional<z.ZodNumber>>;
  return z.object({ changes: z.strictObject(shape), editedAt: z.int().min(EARLIEST_EDIT) });
}

export const settingsSave = saveSchema<SettingKey>(SETTING_FIELDS);
export const houseSave = saveSchema<HouseKey>(HOUSE_FIELDS);

/** Stored data can be older than the code, so drop what we no longer know instead of crashing. */
function readChanges<K extends string>(fields: Record<K, Field>, stored: unknown): Changes<K> {
  const result: Changes<K> = {};
  if (typeof stored !== "object" || stored === null) return result;
  const values = stored as Record<string, unknown>;
  for (const key of Object.keys(fields) as K[]) {
    const value = values[key];
    const { min, max } = fields[key];
    if (typeof value === "number" && value >= min && value <= max) result[key] = value;
  }
  return result;
}

export const readSettings = (stored: unknown): SettingsChanges => readChanges<SettingKey>(SETTING_FIELDS, stored);
export const readHouse = (stored: unknown): HouseChanges => readChanges<HouseKey>(HOUSE_FIELDS, stored);
