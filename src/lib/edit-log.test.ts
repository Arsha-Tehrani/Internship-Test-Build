import { describe, expect, it } from "vitest";
import { allEdits, editKey, isNews, markSaved, parseEdit, recordEdit } from "./edit-log";

function memoryStore() {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    key: (i: number) => [...items.keys()][i] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe("edit log", () => {
  it("keeps the newest edit of each item", () => {
    const store = memoryStore();
    recordEdit(store, "settings", { k: 0.1 }, 1);
    recordEdit(store, "settings", { k: 0.2 }, 2);
    recordEdit(store, "shortlist:P001", false, 3);
    expect(allEdits(store)).toEqual([
      ["settings", { value: { k: 0.2 }, editedAt: 2 }],
      ["shortlist:P001", { value: false, editedAt: 3 }],
    ]);
  });

  it("does not mark a newer edit as saved when an older save finishes", () => {
    const store = memoryStore();
    recordEdit(store, "settings", { k: 0.2 }, 2);
    markSaved(store, "settings", 1, 10);
    expect(allEdits(store)[0][1].savedAt).toBeUndefined();
    markSaved(store, "settings", 2, 10);
    expect(allEdits(store)[0][1].savedAt).toBe(10);
  });

  it("knows which edits a page is missing", () => {
    expect(isNews({ value: 1, editedAt: 5 }, 0, 100)).toBe(true); // never confirmed
    expect(isNews({ value: 1, editedAt: 5, savedAt: 101 }, 0, 100)).toBe(true); // landed after the page was asked for
    expect(isNews({ value: 1, editedAt: 5, savedAt: 99 }, 0, 100)).toBe(false); // already in the page
    expect(isNews({ value: 1, editedAt: 5 }, 5, 100)).toBe(false); // already applied
  });

  it("ignores junk and keys from elsewhere", () => {
    const store = memoryStore();
    store.setItem("other", "1");
    store.setItem("deal-ranker:settings", "{broken");
    expect(allEdits(store)).toEqual([]);
    expect(parseEdit(null)).toBeNull();
    expect(editKey("other")).toBeNull();
  });

  it.each([
    '{"editedAt":1e400,"value":{}}',
    '{"editedAt":-1,"value":{}}',
    '{"editedAt":1.5,"value":{}}',
    '{"editedAt":1,"savedAt":"2","value":{}}',
    '{"editedAt":1,"savedAt":null,"value":{}}',
    '{"editedAt":1,"value":null}',
    '{"editedAt":1,"value":[]}',
    '{"editedAt":1,"value":{"price":1e400}}',
  ])("ignores malformed edits %s", (text) => {
    expect(parseEdit(text)).toBeNull();
  });

  it("keeps valid records when one read fails and tolerates unavailable storage", () => {
    const store = memoryStore();
    recordEdit(store, "settings", {}, 1);
    recordEdit(store, "house:a", {}, 2);
    const denied = () => { throw new Error("denied"); };
    const partial = { ...store, getItem: (key: string) => key.endsWith("settings") ? denied() : store.getItem(key) };
    expect(allEdits(partial)).toEqual([["house:a", { value: {}, editedAt: 2 }]]);
    expect(() => markSaved(partial, "settings", 1, 2)).not.toThrow();
    expect(allEdits({ ...store, get length(): number { return denied(); } })).toEqual([]);
  });

  it("carries on when storage refuses to write", () => {
    const full = { ...memoryStore(), setItem: () => { throw new Error("full"); } };
    expect(() => recordEdit(full, "settings", {}, 1)).not.toThrow();
  });
});
