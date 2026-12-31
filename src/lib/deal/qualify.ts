/**
 * Computers can't store most fractions exactly, so a return that equals the minimum on paper can come out
 * a hair under it. This is far smaller than anything a real price could cause.
 */
const FLOAT_ERROR = 1e-12;

/** The one rule for what qualifies: the unrounded return is at least the minimum. No score is involved. */
export function qualifies(returnRate: number | null, minimum: number): boolean {
  return Number.isFinite(minimum) && minimum > 0 && returnRate !== null && Number.isFinite(returnRate) && returnRate >= minimum - FLOAT_ERROR;
}
