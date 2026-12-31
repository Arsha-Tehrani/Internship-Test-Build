import { describe, expect, it } from "vitest";
import { HOUSE_FIELDS, SETTING_FIELDS, SETTING_KEYS } from "@/lib/deal";
import { fieldText, inputText, parseInput } from "./field-text";

describe("text boxes", () => {
  it("shows and reads back every default without changing it", () => {
    for (const key of SETTING_KEYS) {
      const field = SETTING_FIELDS[key];
      expect(parseInput(field, inputText(field, field.value)), key).toEqual({ value: field.value });
    }
  });

  it("accepts what people really type", () => {
    expect(parseInput(HOUSE_FIELDS.repairs, "$25,500")).toEqual({ value: 25_500 });
    expect(parseInput(HOUSE_FIELDS.repairs, " 0 ")).toEqual({ value: 0 });
    expect(parseInput(HOUSE_FIELDS.vacancyRate, "7.6")).toEqual({ value: 0.076 });
    expect(parseInput(HOUSE_FIELDS.vacancyRate, "7.")).toEqual({ value: 0.07 });
  });

  it("preserves scoring exponents and converts recommendation percentages", () => {
    for (const exponent of [0.9583180505978206, 2.960909192485572]) {
      const field = exponent < 1 ? SETTING_FIELDS.flipCurve : SETTING_FIELDS.rentalCurve;
      expect(parseInput(field, inputText(field, exponent))).toEqual({ value: exponent });
    }
    expect(parseInput(SETTING_FIELDS.appreciation, "−2.5%")).toEqual({ value: -0.025 });
    expect(parseInput(SETTING_FIELDS.alternativeReturn, "10")).toEqual({ value: 0.1 });
    expect(parseInput(SETTING_FIELDS.tolerance, "2")).toEqual({ value: 0.02 });
    expect(parseInput(SETTING_FIELDS.tolerance, "-1")).toHaveProperty("problem");
  });

  it("explains what is wrong", () => {
    for (const bad of ["", "abc", "-", "1e9", "1.2.3", "1,2", "3$5", "12%", "1 2", "$$42"]) expect(parseInput(HOUSE_FIELDS.repairs, bad)).toEqual({ problem: "Enter a number." });
    expect(parseInput(HOUSE_FIELDS.repairs, "-5")).toEqual({ problem: "Enter $0 to $2,000,000." });
    expect(parseInput(HOUSE_FIELDS.taxRate, "50")).toEqual({ problem: "Enter 0% to 10%." });
  });

  it("reads well in a sentence", () => {
    expect(fieldText(HOUSE_FIELDS.holdingMonths, 5)).toBe("5 months");
    expect(fieldText(HOUSE_FIELDS.holdingMonths, 1)).toBe("1 month");
    expect(fieldText(HOUSE_FIELDS.vacancyRate, 0.076)).toBe("7.6% of rent");
    expect(fieldText(HOUSE_FIELDS.monthlyUtilities, 250)).toBe("$250 a month");
  });
});
