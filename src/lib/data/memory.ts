import properties from "../../../data/properties.json";
import { parseSeed } from "@/lib/seed-data";
import type { DataClient, LoadAppData } from "./contract";

/** TEMPORARY. Lets the UI be built before the backend. Nothing here survives a refresh. */
export const memoryLoad: LoadAppData = async () => ({
  listings: parseSeed(properties),
  settings: {},
  houses: {},
  shortlist: [],
});

export const memoryClient: DataClient = {
  async saveSettings() {},
  async saveHouse() {},
  async setShortlisted() {},
};
