import { describe, expect, it } from "vitest";
import { SETTING_KEYS } from "@/lib/deal";
import { countChanged, SHOWN_KEYS, stateKeys } from "./groups";

describe("settings groups", () => {
  it("shows every setting exactly once", () => {
    expect([...SHOWN_KEYS].sort()).toEqual([...SETTING_KEYS].sort());
  });

  it("counts only what was changed", () => {
    expect(countChanged({})).toBe(0);
    expect(countChanged({ flipTarget: 0.2, "taxRate.TX": 0 })).toBe(2);
    expect(countChanged({ flipTarget: 0.2, "taxRate.TX": 0 }, stateKeys("TX"))).toBe(1);
  });
});
