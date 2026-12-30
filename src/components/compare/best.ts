/** Which values in a row are the strongest. `prefer` says which way is better, since more is not always better. */
export function bestOf(values: readonly (number | null)[], prefer: "high" | "low"): boolean[] {
  const none = values.map(() => false);
  const known = values.filter((value): value is number => value !== null && Number.isFinite(value));
  if (known.length < 2) return none;
  const best = prefer === "high" ? Math.max(...known) : Math.min(...known);
  // Nothing stands out when they are all the same, and the smallest loss is not a strength.
  if (known.every((value) => value === best) || (prefer === "high" && best <= 0)) return none;
  return values.map((value) => value === best);
}
