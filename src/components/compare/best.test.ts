import { describe, expect, it } from "vitest";
import { bestOf } from "./best";

describe("bestOf", () => {
  it("prefers more profit and less cash", () => {
    expect(bestOf([10, 30, 20], "high")).toEqual([false, true, false]);
    expect(bestOf([10, 30, 20], "low")).toEqual([true, false, false]);
  });
  it("marks a shared best on both", () => expect(bestOf([30, 30, 20], "high")).toEqual([true, true, false]));
  it("marks nothing when all are equal, only one is known, or the best is a loss", () => {
    expect(bestOf([5, 5], "low")).toEqual([false, false]);
    expect(bestOf([5, null], "high")).toEqual([false, false]);
    expect(bestOf([-5, -9], "high")).toEqual([false, false]);
  });
  it("skips unknown values", () => expect(bestOf([null, 4, 7], "low")).toEqual([false, true, false]));
});
