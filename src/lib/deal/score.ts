/** Our defaults for how fast a score moves around the target. Never tied to the target. She can unlock and change them in Settings. */
export const P_FLIP = 0.9583180505978206;
export const P_RENTAL = 2.960909192485572;

/** Where the scale is anchored: a return equal to the minimum scores 50. Never used to decide what qualifies. */
export const MEETS_TARGET = 50;

/** 0 to 100. `base` is Maya's target, or the national typical for the market score. */
export function scoreReturn(returnRate: number, base: number, p: number): number {
  if (!Number.isFinite(returnRate) || returnRate <= 0 || !Number.isFinite(base) || base <= 0 || !Number.isFinite(p) || p <= 0) return 0;
  return 100 * (1 - 0.5 ** ((returnRate / base) ** p));
}

export function adjustedScore(baseScore: number, stressScore: number): number {
  return 0.8 * baseScore + 0.2 * stressScore;
}

/** The better score, plus a bonus for a backup plan. A weak backup never lowers it. */
export function combineScores(a: number, b: number, k: number): number {
  const high = Math.max(a, b);
  const low = Math.min(a, b);
  return high + (Math.min(1, Math.max(0, k)) * (100 - high) * low) / 100;
}
