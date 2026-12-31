import { describe, expect, it } from "vitest";
import properties from "../../../data/properties.json";
import { parseSeed } from "../seed-data";
import { calculateFlip, calculateRental } from "./calculate";
import { geographyFor, stateFor } from "./geography";
import { resolveInputs } from "./resolve";

const listings = parseSeed(properties);
const house = listings[0];
const seedCosts = {
  TX: [0.014, 4582], GA: [0.0079, 2301], TN: [0.0049, 3198], IN: [0.0076, 2869], MO: [0.0089, 3783],
};

describe("geographic costs", () => {
  it("retains the verified rates for every supplied listing", () => {
    expect(new Set(listings.map(l => l.state))).toEqual(new Set(Object.keys(seedCosts)));
    for (const listing of listings) {
      const { taxRate, insurance } = resolveInputs(listing, {}, {}).inputs;
      expect([taxRate, insurance]).toEqual(seedCosts[listing.state as keyof typeof seedCosts]);
    }
  });

  it("covers all states and DC by code and name with independent reference years", () => {
    const codes = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY";
    for (const code of codes.split(" ")) {
      const listing = { ...house, state: code.toLowerCase() };
      const tax = geographyFor(listing, "taxRate");
      const insurance = geographyFor(listing, "insurance");
      expect(tax?.year).toBe("2024");
      expect(tax?.value).toBeGreaterThan(0);
      expect(insurance?.year).toBe("2026");
      expect(insurance?.value).toBeGreaterThan(0);
      expect(stateFor({ ...listing, state: "  " + tax?.area.toLowerCase() + " " })).toBe(code);
    }
  });

  it.each([
    ["", "10 Main St, Miami, fl 33101-1234", "FL"],
    ["?", "10 Main St Charleston West   Virginia 25301", "WV"],
    ["", "10 Main St, Atlanta, Georgia", "GA"],
    ["", "Washington, D.C. 20001", "DC"],
    [" tExAs ", "10 Main St, Miami, FL 33101", "TX"],
  ])("parses %s and %s", (state, address, code) => {
    expect(stateFor({ ...house, state, address })).toBe(code);
  });

  it.each(["", "Springfield", "Texas Ave", "123 In St, ???", "Miami, FL 3333"])(
    "does not guess a state from an ambiguous city or malformed address %s", address => {
      const listing = { ...house, state: "ZZ", city: "Springfield", address, zip: "" };
      expect(resolveInputs(listing, {}, {}).inputs).toMatchObject({ taxRate: null, insurance: null });
      expect(resolveInputs(listing, {}, { insurance: 500 }).inputs).toMatchObject({ taxRate: null, insurance: 500 });
    },
  );

  it("does not treat a city named Washington as the state", () => {
    expect(stateFor({ ...house, state: "", city: "Washington", address: "10 Main St, Washington 20001" })).toBeNull();
  });

  it("honors per-field overrides, including zero, and restores inherited values on reset", () => {
    const listing = { ...house, state: "", address: "Austin, tx 78701" };
    const settings = { "insurance.TX": 3100, "taxRate.TX": 0 };
    const { details } = resolveInputs(listing, settings, { insurance: 0 });
    expect(details.insurance).toMatchObject({ source: "house", value: 0, original: 3100, originalSource: "settings" });
    expect(details.taxRate).toMatchObject({ source: "settings", value: 0 });
    expect(resolveInputs(listing, settings, {}).inputs.insurance).toBe(3100);
    expect(resolveInputs(listing, {}, {}).details.insurance).toMatchObject({ value: 4582, source: "default" });
    expect(resolveInputs({ ...listing, state: "Florida" }, settings, {}).inputs)
      .toMatchObject({ taxRate: 0.0078, insurance: 8471 });
  });

  it.each([120000, 240000])("charges tax and premium once at a purchase price of %i", price => {
    const { inputs } = resolveInputs({ ...house, state: "TX" }, {}, {
      price, holdingMonths: 3.5, monthlyUtilities: 150, monthlyRent: 2000,
      vacancyRate: 0, managementRate: 0, maintenanceRate: 0,
    });
    const flip = calculateFlip(inputs);
    const rental = calculateRental(inputs);
    const annualTax = price * 0.014;
    const holding = (annualTax / 12 + 4582 / 12 + 150) * 3.5;
    expect(flip?.holdingCosts).toBeCloseTo(holding, 8);
    expect(flip?.cashIn).toBeCloseTo(price + house.repairs! + price * inputs.buyingRate! + holding, 8);
    expect(rental?.propertyTax).toBe(annualTax);
    expect(rental?.insurance).toBe(4582);
    expect(rental?.profit).toBeCloseTo(24000 - annualTax - 4582, 8);
  });
});
