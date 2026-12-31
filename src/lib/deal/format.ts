/** Display only. Never feed these back into the math. */

const NONE = "–";
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Drops "-0", and uses a real minus sign. */
const tidy = (text: string) => (/[1-9]/.test(text) ? text.replace("-", "−") : text.replace("-", ""));

/** "$189,000" */
export function formatMoney(value: number | null | undefined): string {
  return isNumber(value) ? tidy(usd.format(value)) : NONE;
}

/** "$110k", for cards */
export function formatMoneyShort(value: number | null | undefined): string {
  if (!isNumber(value)) return NONE;
  const size = Math.abs(value);
  if (size < 999.5) return formatMoney(value);
  const text = size < 999_500 ? `$${Math.round(size / 1000)}k` : `$${(size / 1_000_000).toFixed(1)}M`;
  return value < 0 ? `−${text}` : text;
}

/** 0.1234 becomes "12.3%" */
export function formatPercent(value: number | null | undefined, digits = 1): string {
  return isNumber(value) ? tidy(`${(value * 100).toFixed(digits)}%`) : NONE;
}

/** Whole number, never higher than 99. */
export function formatScore(score: number | null | undefined): string {
  return isNumber(score) ? String(Math.min(99, Math.round(score))) : NONE;
}

export function formatYears(value: number | null | undefined): string {
  return isNumber(value) ? `${value.toFixed(1)} years` : NONE;
}

/** "43.1 points above", next to a return in percent. Never says "0.0 points". */
export function formatGap(rate: number, minimum: number, qualified: boolean): string {
  const points = Math.abs((rate - minimum) * 100).toFixed(1);
  if (points === "0.0") return qualified ? "Right at" : "Just below";
  return `${points} percentage points ${qualified ? "above" : "below"}`;
}
