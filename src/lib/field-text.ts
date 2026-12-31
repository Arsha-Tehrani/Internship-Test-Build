import type { Field } from "@/lib/deal";

const number = (value: number, digits: number) => value.toLocaleString("en-US", { maximumFractionDigits: digits });
const isNumber = (value: number | null): value is number => value !== null && Number.isFinite(value);

/** What a text box shows: "7.6%", "$25,000", "5" */
export function inputText(field: Field, value: number | null): string {
  if (!isNumber(value)) return "";
  if (field.unit === "percent") return `${number(value * 100, 3)}%`;
  if (field.unit === "money") return `$${number(value, 2)}`;
  // Editable scoring exponents must round-trip at full precision.
  return field.unit === "number" ? String(value) : number(value, 3);
}

/** The same value in a sentence: "7.6% of rent", "$250 a month", "5 months" */
export function fieldText(field: Field, value: number | null): string {
  if (!isNumber(value)) return "Needs data";
  const text = inputText(field, value) + (field.unit === "months" ? (value === 1 ? " month" : " months") : "");
  return field.per ? `${text} ${field.per}` : text;
}

/** Turns typed text into a stored value, or says what is wrong in plain words. */
export function parseInput(field: Field, text: string): { value: number } | { problem: string } {
  let token = text.trim().replace("\u2212", "-");
  if (field.unit === "money") token = token.replace(/^\$\s*/, "");
  if (field.unit === "percent") token = token.replace(/\s*%$/, "");
  // Never turn an incomplete grouping or a misplaced symbol into a different amount.
  if (!/^-?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(token)) {
    return { problem: "Enter a number." };
  }
  const cleaned = token.replaceAll(",", "");
  const value = field.unit === "percent" ? Number((Number(cleaned) / 100).toPrecision(12)) : Number(cleaned);
  if (value < field.min || value > field.max) {
    return { problem: `Enter ${inputText(field, field.min)} to ${inputText(field, field.max)}.` };
  }
  return { value };
}
