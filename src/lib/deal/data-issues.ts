import { HOUSE_FIELDS } from "./defaults";
import { formatMoney } from "./format";
import { stateFor } from "./geography";
import { HOUSE_ESTIMATE_KEYS } from "./types";
import type { DataIssue, HouseKey, Listing, ResolvedInputs } from "./types";
import { isZip, stateOfZip } from "./zip";

const OLDEST_YEAR = 1700;

/**
 * Values that are missing or can't be right. Unlike a warning, one of these keeps a house out of the ranking,
 * because its results can't be trusted. A value she enters herself replaces the listing's, so it clears the issue.
 */
export function findDataIssues(listing: Listing, resolved: ResolvedInputs): DataIssue[] {
  const issues: DataIssue[] = [];
  const add = (title: string, detail: string, keys: HouseKey[] = []) => issues.push({ title, detail, keys });

  for (const key of HOUSE_ESTIMATE_KEYS) {
    const { value, source } = resolved.details[key];
    const { label, min, max } = HOUSE_FIELDS[key];
    const name = key === "price" ? "Asking price" : key === "repairs" ? "Repair cost" : label;
    if (value === null || !Number.isFinite(value)) add(`${name} is missing`, "The listing doesn't give it.", [key]);
    else if (value < min || value > max) add(`${name} can't be right`, `The listing says ${formatMoney(value)}. We expect ${formatMoney(min)} to ${formatMoney(max)}.`, [key]);
    else if (key === "monthlyRent" && value === 0 && source === "listing") add("Rent is missing", "The listing says $0.", [key]);
  }

  // Location only decides the tax and insurance. Once she has entered both, it no longer affects the results.
  const costs = (["taxRate", "insurance"] as const).filter((key) => resolved.details[key].source !== "house");
  if (costs.length > 0) {
    const state = stateFor(listing);
    const byZip = stateOfZip(listing.zip);
    const zip = listing.zip.trim();
    const fix = "Enter the property tax and insurance for this house, or check its location.";
    if (state === null) add(listing.state.trim() ? "State isn't recognized" : "State is missing", fix, costs);
    if (!zip) add("ZIP code is missing", fix, costs);
    else if (!isZip(zip)) add("ZIP code can't be right", `The listing says ${zip}. ${fix}`, costs);
    else if (state !== null && byZip !== null && byZip !== state) {
      add("State and ZIP code don't match", `${zip} is in ${byZip}, but the listing says ${state}. ${fix}`, costs);
    }
  }

  const source = "Check it with the listing source.";
  if (!listing.address.trim()) add("Address is missing", source);
  if (!listing.city.trim()) add("City is missing", source);
  if (!(listing.sqft > 0)) add("Square feet can't be right", `The listing says ${listing.sqft}. ${source}`);
  if (!(listing.beds >= 0)) add("Bedroom count can't be right", `The listing says ${listing.beds}. ${source}`);
  if (!(listing.baths > 0)) add("Bath count can't be right", `The listing says ${listing.baths}. ${source}`);
  if (!(listing.yearBuilt >= OLDEST_YEAR && listing.yearBuilt <= new Date().getFullYear() + 2)) {
    add("Year built can't be right", `The listing says ${listing.yearBuilt}. ${source}`);
  }
  if (!(listing.daysListed >= 0)) add("Days listed can't be right", `The listing says ${listing.daysListed}. ${source}`);
  return issues;
}
