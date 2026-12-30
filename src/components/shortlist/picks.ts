/** Which saved houses are being compared. */

export const MAX_COMPARE = 3;
export const MIN_COMPARE = 2;

/**
 * `chosen` is null until she picks something herself. Until then the best saved houses are picked for her.
 * A house that is no longer saved drops out. The order always follows `saved`, which is best first.
 */
export function currentPicks(saved: readonly string[], chosen: readonly string[] | null): string[] {
  if (chosen === null) return saved.slice(0, MAX_COMPARE);
  return saved.filter((id) => chosen.includes(id)).slice(0, MAX_COMPARE);
}

/** Adds or takes out one house. Returns null when there is no room for it. */
export function togglePick(picks: readonly string[], id: string): string[] | null {
  if (picks.includes(id)) return picks.filter((other) => other !== id);
  return picks.length >= MAX_COMPARE ? null : [...picks, id];
}

/**
 * What is chosen after a saved house is removed. With more saved than fit, the next best house must not slide into
 * the comparison on its own. When everything left fits and she never chose, all of it stays picked for her.
 */
export function chosenAfterRemoval(saved: readonly string[], chosen: readonly string[] | null, id: string): string[] | null {
  if (chosen === null && saved.length - 1 <= MAX_COMPARE) return null;
  return currentPicks(saved, chosen).filter((other) => other !== id);
}
