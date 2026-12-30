import { readdirSync, readFileSync } from "node:fs";
import type { Answer } from "@/lib/deal/test-answers";

/** Invented houses with their right answers. scripts/make_sample.py makes them. For tests only. */
export interface Sample {
  name: string;
  houses: { id: string; address: string; group: string; status: string; city: string; state: string }[];
  ranking: string[];
  listings: Answer[];
}

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));

/** Every sample we have, so a new one is tested together with the old ones. */
export const samples: Sample[] = readdirSync("data/samples", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => ({ name, houses: read(`data/samples/${name}/houses.json`), ...read(`data/samples/${name}/expected.json`) }));
