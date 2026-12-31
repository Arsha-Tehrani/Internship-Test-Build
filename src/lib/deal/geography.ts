import { SETTING_FIELDS, STATE_NAMES } from "./defaults";
import { STATES } from "./types";
import type { Listing, StateCostKey } from "./types";
import { stateOfZip } from "./zip";

interface Region {
  area: string;
  taxRate: number;
  insurance: number;
}

// Additional states use the same two tables as the configurable states. See docs/GEOGRAPHY.md.
const regions = new Map<string, Region>(Object.entries({
  AK: { area: "Alaska", taxRate: 0.0094, insurance: 1492 },
  AL: { area: "Alabama", taxRate: 0.0037, insurance: 3716 },
  AR: { area: "Arkansas", taxRate: 0.0056, insurance: 3195 },
  AZ: { area: "Arizona", taxRate: 0.0048, insurance: 2397 },
  CA: { area: "California", taxRate: 0.007, insurance: 1653 },
  CO: { area: "Colorado", taxRate: 0.005, insurance: 5511 },
  CT: { area: "Connecticut", taxRate: 0.0154, insurance: 2132 },
  DC: { area: "District of Columbia", taxRate: 0.006, insurance: 1558 },
  DE: { area: "Delaware", taxRate: 0.0054, insurance: 1461 },
  FL: { area: "Florida", taxRate: 0.0078, insurance: 8471 },
  HI: { area: "Hawaii", taxRate: 0.0029, insurance: 738 },
  IA: { area: "Iowa", taxRate: 0.0133, insurance: 3148 },
  ID: { area: "Idaho", taxRate: 0.005, insurance: 2412 },
  IL: { area: "Illinois", taxRate: 0.0188, insurance: 2802 },
  KS: { area: "Kansas", taxRate: 0.0121, insurance: 5289 },
  KY: { area: "Kentucky", taxRate: 0.0074, insurance: 4471 },
  LA: { area: "Louisiana", taxRate: 0.0055, insurance: 5185 },
  MA: { area: "Massachusetts", taxRate: 0.01, insurance: 2112 },
  MD: { area: "Maryland", taxRate: 0.0092, insurance: 2242 },
  ME: { area: "Maine", taxRate: 0.0098, insurance: 1299 },
  MI: { area: "Michigan", taxRate: 0.0119, insurance: 3071 },
  MN: { area: "Minnesota", taxRate: 0.01, insurance: 3333 },
  MS: { area: "Mississippi", taxRate: 0.0058, insurance: 2602 },
  MT: { area: "Montana", taxRate: 0.0061, insurance: 3221 },
  NC: { area: "North Carolina", taxRate: 0.0066, insurance: 3799 },
  ND: { area: "North Dakota", taxRate: 0.0092, insurance: 2846 },
  NE: { area: "Nebraska", taxRate: 0.0144, insurance: 5513 },
  NH: { area: "New Hampshire", taxRate: 0.015, insurance: 1324 },
  NJ: { area: "New Jersey", taxRate: 0.0188, insurance: 1449 },
  NM: { area: "New Mexico", taxRate: 0.0063, insurance: 3497 },
  NV: { area: "Nevada", taxRate: 0.005, insurance: 1876 },
  NY: { area: "New York", taxRate: 0.013, insurance: 1844 },
  OH: { area: "Ohio", taxRate: 0.0131, insurance: 2109 },
  OK: { area: "Oklahoma", taxRate: 0.0079, insurance: 5378 },
  OR: { area: "Oregon", taxRate: 0.0081, insurance: 1647 },
  PA: { area: "Pennsylvania", taxRate: 0.0126, insurance: 1434 },
  RI: { area: "Rhode Island", taxRate: 0.0112, insurance: 2379 },
  SC: { area: "South Carolina", taxRate: 0.0049, insurance: 2870 },
  SD: { area: "South Dakota", taxRate: 0.01, insurance: 3740 },
  UT: { area: "Utah", taxRate: 0.0048, insurance: 1771 },
  VA: { area: "Virginia", taxRate: 0.0078, insurance: 1939 },
  VT: { area: "Vermont", taxRate: 0.0151, insurance: 1017 },
  WA: { area: "Washington", taxRate: 0.0075, insurance: 1766 },
  WI: { area: "Wisconsin", taxRate: 0.0132, insurance: 1836 },
  WV: { area: "West Virginia", taxRate: 0.0051, insurance: 1961 },
  WY: { area: "Wyoming", taxRate: 0.0053, insurance: 2075 },
}));
for (const code of STATES) {
  regions.set(code, {
    area: STATE_NAMES[code],
    taxRate: SETTING_FIELDS[`taxRate.${code}`].value,
    insurance: SETTING_FIELDS[`insurance.${code}`].value,
  });
}

const aliases = new Map<string, string>();
for (const [code, region] of regions) {
  aliases.set(code, code);
  aliases.set(region.area.toUpperCase(), code);
}
aliases.set("D.C.", "DC");
aliases.set("WASHINGTON, D.C.", "DC");

function normalize(value: string | undefined) {
  return value?.trim().replace(/\s+/g, " ").toUpperCase() ?? "";
}

// Accept the state field, or a state in the address that nothing contradicts. Never search arbitrary street or city words.
export function stateFor(listing: Listing): string | null {
  const structured = aliases.get(normalize(listing.state));
  if (structured) return structured;

  const address = normalize(listing.address);
  const withoutZip = address.replace(/[ ,]+\d{5}(?:-\d{4})?$/, "");
  const last = withoutZip.split(",").at(-1)?.trim() ?? "";
  const city = normalize(listing.city);
  if (city && last === city && !withoutZip.slice(0, -last.length).includes(city)) return null;
  if (withoutZip === address) {
    // Without a ZIP code to confirm it, "100 Peachtree St, NE" could be a street direction. "Street, City, NE" can't.
    return address.split(",").length > 2 ? aliases.get(last) ?? null : null;
  }
  const byZip = stateOfZip(address.slice(withoutZip.length).replace(/^[ ,]+/, ""));
  // Longest first so West Virginia never resolves to Virginia.
  const words = last.split(" ");
  for (let count = Math.min(3, words.length); count > 0; count--) {
    const code = aliases.get(words.slice(-count).join(" "));
    // "6302 Maple Ct 76114" ends in CT, but that ZIP code is in Texas.
    if (code) return code === byZip ? code : null;
  }
  return null;
}

const references = {
  taxRate: {
    source: "Redfin", year: "2024",
    url: "https://www.redfin.com/blog/property-taxes-by-state/",
    basis: "Statewide effective annual property tax rate applied to the assumed purchase price.",
  },
  insurance: {
    source: "Insurance.com", year: "2026",
    url: "https://www.insurance.com/home-and-renters-insurance/states-where-home-insurance-got-cheaper/",
    basis: "Annual homeowners premium for $300,000 each in dwelling and liability coverage, a $1,000 deductible and a 2% hurricane deductible where applicable.",
  },
};

export function geographyFor(listing: Listing, key: StateCostKey) {
  const region = regions.get(stateFor(listing) ?? "");
  return region ? { value: region[key], area: region.area, ...references[key] } : null;
}
