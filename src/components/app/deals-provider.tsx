"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AppData, VisitorData } from "@/lib/data/contract";
import { dataClient } from "@/lib/data/client";
import { allEdits, editKey, isNews, markSaved, parseEdit, recordEdit, type Edit } from "@/lib/edit-log";
import { SaveQueue, type SaveStatus } from "@/lib/save-queue";
import {
  evaluateListing, rankDeals, resolveInputs, SETTING_FIELDS,
  type HouseChanges, type HouseKey, type RankedDeal, type SettingKey, type SettingsChanges,
} from "@/lib/deal";

interface DealsContext {
  /** Every house, best first. Recalculated the moment anything changes. */
  deals: RankedDeal[];
  settings: SettingsChanges;
  shortlist: string[];
  setSetting(key: SettingKey, value: number): void;
  /** No keys means every setting. */
  resetSettings(keys?: SettingKey[]): void;
  setHouseValue(listingId: string, key: HouseKey, value: number): void;
  /** No key means every change on this house. */
  resetHouse(listingId: string, key?: HouseKey): void;
  toggleShortlist(listingId: string): void;
  saveStatus: SaveStatus;
  retrySave(): void;
}

const Context = createContext<DealsContext | null>(null);

export function useDeals(): DealsContext {
  const value = useContext(Context);
  if (!value) throw new Error("useDeals must be used inside DealsProvider");
  return value;
}

function without<T extends object>(source: T, keys: readonly (keyof T)[]): T {
  const copy = { ...source };
  for (const key of keys) delete copy[key];
  return copy;
}

/** Setting a value back to what it was counts as not changed. */
const same = (a: number, b: number | null) => b !== null && Math.abs(a - b) < 1e-9;

/** One thing that is saved on its own. */
type Item = "settings" | `house:${string}` | `shortlist:${string}`;
const idOf = (item: string) => item.slice(item.indexOf(":") + 1);

/** The same data with one item replaced. */
function withItem(data: VisitorData, item: string, value: unknown): VisitorData {
  const id = idOf(item);
  if (item === "settings") return { ...data, settings: value as SettingsChanges };
  if (item.startsWith("house:")) return { ...data, houses: { ...data.houses, [id]: value as HouseChanges } };
  const others = data.shortlist.filter((other) => other !== id);
  return { ...data, shortlist: value ? [...others, id] : others };
}

function sendItem(item: string, value: unknown, editedAt: number): Promise<void> {
  if (item === "settings") return dataClient.saveSettings(value as SettingsChanges, editedAt);
  if (item.startsWith("house:")) return dataClient.saveHouse(idOf(item), value as HouseChanges, editedAt);
  return dataClient.setShortlisted(idOf(item), Boolean(value));
}

/** null when the browser has storage turned off. */
function browserStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function DealsProvider({ initial, children }: { initial: AppData; children: React.ReactNode }) {
  const { listings } = initial;
  const [data, setData] = useState<VisitorData>(initial);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  // Event handlers read and write this, so quick edits never work from an old copy.
  const latest = useRef<VisitorData>(initial);
  /** When the newest edit we have of each item was made. */
  const known = useRef(new Map<string, number>());
  const lastEdit = useRef(0);
  const queue = useRef<SaveQueue | null>(null);

  const apply = useCallback((item: string, value: unknown, editedAt: number) => {
    known.current.set(item, editedAt);
    lastEdit.current = Math.max(lastEdit.current, editedAt);
    latest.current = withItem(latest.current, item, value);
    setData(latest.current);
  }, []);

  const save = useCallback((item: string, value: unknown, editedAt: number, delay?: number) => {
    queue.current ??= new SaveQueue(setSaveStatus);
    queue.current.add(
      item,
      async () => {
        await sendItem(item, value, editedAt);
        const store = browserStore();
        if (store) markSaved(store, item, editedAt, Date.now());
      },
      delay,
    );
  }, []);

  const edit = useCallback((item: Item, value: unknown, delay?: number) => {
    const editedAt = Math.max(Date.now(), lastEdit.current + 1);
    const store = browserStore();
    if (store) recordEdit(store, item, value, editedAt);
    apply(item, value, editedAt);
    save(item, value, editedAt, delay);
  }, [apply, save]);

  useEffect(() => {
    const store = browserStore();
    // A second of slack, because this and Date.now() are not exactly the same clock.
    const pageAskedFor = performance.timeOrigin - 1000;
    const takeIn = (item: string, found: Edit) => {
      if (!isNews(found, known.current.get(item) ?? 0, pageAskedFor)) return false;
      if (item !== "settings" && !listings.some((l) => l.id === idOf(item))) return false;
      apply(item, found.value, found.editedAt);
      return true;
    };
    const catchUp = () => store && allEdits(store).filter(([item, found]) => takeIn(item, found));

    // Edits the server never confirmed: made right before a refresh, or while offline. Send them again.
    for (const [item, found] of catchUp() || []) {
      if (found.savedAt === undefined) save(item, found.value, found.editedAt, 0);
    }

    const fromOtherTab = (event: StorageEvent) => {
      const item = editKey(event.key);
      const found = parseEdit(event.newValue);
      if (item !== null && found) takeIn(item, found);
    };
    const flush = () => queue.current?.flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
      // A phone can freeze a tab in the background, and then it misses what other tabs say.
      else catchUp();
    };
    window.addEventListener("storage", fromOtherTab);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    // From here on the page reacts to typing and taps. Shows up in browser timing tools, and the browser tests wait for it.
    performance.mark("app-ready");
    return () => {
      window.removeEventListener("storage", fromOtherTab);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [apply, listings, save]);

  const actions = useMemo(() => ({
    setSetting(key: SettingKey, value: number) {
      const { settings } = latest.current;
      edit("settings", same(value, SETTING_FIELDS[key].value) ? without(settings, [key]) : { ...settings, [key]: value });
    },
    resetSettings(keys?: SettingKey[]) {
      edit("settings", keys ? without(latest.current.settings, keys) : {});
    },
    setHouseValue(id: string, key: HouseKey, value: number) {
      const listing = listings.find((l) => l.id === id);
      if (!listing) return;
      const changes = latest.current.houses[id] ?? {};
      const { original } = resolveInputs(listing, latest.current.settings, changes).details[key];
      edit(`house:${id}`, same(value, original) ? without(changes, [key]) : { ...changes, [key]: value });
    },
    resetHouse(id: string, key?: HouseKey) {
      edit(`house:${id}`, key ? without(latest.current.houses[id] ?? {}, [key]) : {});
    },
    toggleShortlist(id: string) {
      edit(`shortlist:${id}`, !latest.current.shortlist.includes(id), 0);
    },
    retrySave() {
      queue.current?.retry();
    },
  }), [edit, listings]);

  const deals = useMemo(
    () => rankDeals(listings.map((l) => evaluateListing(l, data.settings, data.houses[l.id]))),
    [listings, data.settings, data.houses],
  );

  const value = useMemo(
    () => ({ deals, settings: data.settings, shortlist: data.shortlist, saveStatus, ...actions }),
    [deals, data.settings, data.shortlist, saveStatus, actions],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
