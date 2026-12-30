import type { HouseChanges, Listing, SettingsChanges } from "@/lib/deal";

/** Everything one visitor has changed or saved. */
export interface VisitorData {
  settings: SettingsChanges;
  /** Changes by listing id. */
  houses: Record<string, HouseChanges>;
  /** Listing ids, oldest first. */
  shortlist: string[];
}

export interface AppData extends VisitorData {
  listings: Listing[];
}

/** Runs on the server. Reads the visitor from the cookie. */
export type LoadAppData = () => Promise<AppData>;

/**
 * Runs in the browser. Every call rejects if the save did not work.
 *
 * `changes` is always the full set of changed values, so a reset is the same call without that key.
 * `editedAt` is when Maya made the edit (ms). The server ignores a save older than the one it has.
 */
export interface DataClient {
  saveSettings(changes: SettingsChanges, editedAt: number): Promise<void>;
  saveHouse(listingId: string, changes: HouseChanges, editedAt: number): Promise<void>;
  setShortlisted(listingId: string, saved: boolean): Promise<void>;
}
