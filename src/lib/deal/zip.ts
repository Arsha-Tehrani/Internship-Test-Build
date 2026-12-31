// The first three digits of a ZIP code belong to one state, apart from a handful of border towns.
const PREFIXES = `AK 995-999|AL 350-369|AR 716-729|AZ 850-865|CA 900-961|CO 800-816|CT 060-069|DC 200,202-205|DE 197-199
FL 320-339,341-349|GA 300-319,398-399|HI 967-968|IA 500-528|ID 832-838|IL 600-629|IN 460-479|KS 660-679|KY 400-427
LA 700-714|MA 010-027,055|MD 206-219|ME 039-049|MI 480-499|MN 550-567|MO 630-658|MS 386-397|MT 590-599|NC 270-289
ND 580-588|NE 680-693|NH 030-038|NJ 070-089|NM 870-884|NV 889-898|NY 005,100-149|OH 430-459|OK 730-732,734-749
OR 970-979|PA 150-196|RI 028-029|SC 290-299|SD 570-577|TN 370-385|TX 733,750-799,885|UT 840-847|VA 201,220-246
VT 050-054,056-059|WA 980-994|WI 530-549|WV 247-268|WY 820-831`;

const states = new Map<number, string>();
for (const entry of PREFIXES.split(/[|\n]/)) {
  const [code, ranges] = entry.split(" ");
  for (const range of ranges.split(",")) {
    const [from, to = from] = range.split("-").map(Number);
    for (let prefix = from; prefix <= to; prefix++) states.set(prefix, code);
  }
}

export const isZip = (zip: string) => /^\d{5}(-\d{4})?$/.test(zip.trim());

/** The state a ZIP code is in. null when it isn't a ZIP code we know. */
export const stateOfZip = (zip: string) => (isZip(zip) ? states.get(Number(zip.trim().slice(0, 3))) ?? null : null);
