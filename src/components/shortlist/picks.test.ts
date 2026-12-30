import { describe, expect, it } from "vitest";
import { chosenAfterRemoval, currentPicks, togglePick } from "./picks";

describe("currentPicks", () => {
  it("picks every saved house by default when they fit", () => {
    expect(currentPicks(["a"], null)).toEqual(["a"]);
    expect(currentPicks(["a", "b", "c"], null)).toEqual(["a", "b", "c"]);
  });
  it("picks the best 3 by default when more are saved", () => {
    expect(currentPicks(["a", "b", "c", "d"], null)).toEqual(["a", "b", "c"]);
  });
  it("keeps what she chose, even nothing", () => {
    expect(currentPicks(["a", "b", "c", "d"], ["d", "b"])).toEqual(["b", "d"]);
    expect(currentPicks(["a", "b"], [])).toEqual([]);
  });
  it("drops a house that is no longer saved", () => {
    expect(currentPicks(["a", "c"], ["a", "b"])).toEqual(["a"]);
  });
});

describe("togglePick", () => {
  it("adds and takes out", () => {
    expect(togglePick(["a"], "b")).toEqual(["a", "b"]);
    expect(togglePick(["a", "b"], "a")).toEqual(["b"]);
  });
  it("refuses a 4th, but still lets one be taken out", () => {
    expect(togglePick(["a", "b", "c"], "d")).toBeNull();
    expect(togglePick(["a", "b", "c"], "c")).toEqual(["a", "b"]);
  });
});

describe("chosenAfterRemoval", () => {
  const after = (saved: string[], chosen: string[] | null, id: string) =>
    currentPicks(saved.filter((s) => s !== id), chosenAfterRemoval(saved, chosen, id));

  it("keeps the rest picked when it all fits", () => {
    expect(after(["a", "b", "c"], null, "a")).toEqual(["b", "c"]);
    expect(after(["a", "b", "c", "d"], null, "a")).toEqual(["b", "c", "d"]);
  });
  it("does not slide another house in when there are more than fit", () => {
    expect(after(["a", "b", "c", "d", "e"], null, "a")).toEqual(["b", "c"]);
  });
  it("keeps her own choice", () => {
    expect(after(["a", "b", "c", "d"], ["a", "d"], "a")).toEqual(["d"]);
    expect(after(["a", "b", "c", "d"], ["a", "d"], "b")).toEqual(["a", "d"]);
  });
});
