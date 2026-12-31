import { readdirSync, readFileSync } from "node:fs";
import type { Answer } from "@/lib/deal/test-answers";

type RawEstimates = Record<"list_price" | "arv_estimate" | "repair_estimate" | "rent_estimate_monthly", number | null>;

/** Read from the raw values, so the app's own check is not what decides the right answer. */
export const hasBadData = (house: RawEstimates) =>
  house.list_price === null || house.list_price <= 0 || house.arv_estimate === null || house.arv_estimate <= 0 ||
  house.repair_estimate === null || house.repair_estimate < 0 || house.rent_estimate_monthly === null || house.rent_estimate_monthly <= 0;

/** Invented houses with their right answers. scripts/make_sample.py makes them. For tests only. */
export interface Sample {
  name: string;
  houses: ({ id: string; address: string; group: string; status: string; city: string; state: string } & RawEstimates)[];
  ranking: string[];
  listings: Answer[];
}

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));

/** Every sample we have, so a new one is tested together with the old ones. */
export const samples: Sample[] = readdirSync("data/samples", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => ({ name, houses: read(`data/samples/${name}/houses.json`), ...read(`data/samples/${name}/expected.json`) }));
