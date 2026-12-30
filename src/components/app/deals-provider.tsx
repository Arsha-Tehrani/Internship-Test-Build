"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AppData, VisitorData } from "@/lib/data/contract";
import { dataClient } from "@/lib/data/client";
import { SaveQueue, type SaveStatus } from "@/lib/save-queue";
import {
  evaluateListing, rankDeals, resolveInputs, SETTING_FIELDS,
  type HouseKey, type RankedDeal, type SettingKey, type SettingsChanges,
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

export function DealsProvider({ initial, children }: { initial: AppData; children: React.ReactNode }) {
  const { listings } = initial;
  const [data, setData] = useState<VisitorData>(initial);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  // Event handlers read and write this, so quick edits never work from an old copy.
  const latest = useRef<VisitorData>(initial);
  const lastEdit = useRef(0);
  const queue = useRef<SaveQueue | null>(null);

  const getQueue = useCallback(() => (queue.current ??= new SaveQueue(setSaveStatus)), []);

  const update = useCallback((next: Partial<VisitorData>) => {
    latest.current = { ...latest.current, ...next };
    setData(latest.current);
    lastEdit.current = Math.max(Date.now(), lastEdit.current + 1);
    return lastEdit.current;
  }, []);

  useEffect(() => {
    const flush = () => queue.current?.flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);

  const actions = useMemo(() => {
    const saveSettings = (settings: SettingsChanges) => {
      const editedAt = update({ settings });
      getQueue().add("settings", () => dataClient.saveSettings(settings, editedAt));
    };
    const saveHouse = (id: string, changes: VisitorData["houses"][string]) => {
      const editedAt = update({ houses: { ...latest.current.houses, [id]: changes } });
      getQueue().add(`house:${id}`, () => dataClient.saveHouse(id, changes, editedAt));
    };

    return {
      setSetting(key: SettingKey, value: number) {
        const { settings } = latest.current;
        saveSettings(same(value, SETTING_FIELDS[key].value) ? without(settings, [key]) : { ...settings, [key]: value });
      },
      resetSettings(keys?: SettingKey[]) {
        saveSettings(keys ? without(latest.current.settings, keys) : {});
      },
      setHouseValue(id: string, key: HouseKey, value: number) {
        const listing = listings.find((l) => l.id === id);
        if (!listing) return;
        const changes = latest.current.houses[id] ?? {};
        const { original } = resolveInputs(listing, latest.current.settings, changes).details[key];
        saveHouse(id, same(value, original) ? without(changes, [key]) : { ...changes, [key]: value });
      },
      resetHouse(id: string, key?: HouseKey) {
        saveHouse(id, key ? without(latest.current.houses[id] ?? {}, [key]) : {});
      },
      toggleShortlist(id: string) {
        const { shortlist } = latest.current;
        const saved = !shortlist.includes(id);
        update({ shortlist: saved ? [...shortlist, id] : shortlist.filter((other) => other !== id) });
        getQueue().add(`shortlist:${id}`, () => dataClient.setShortlisted(id, saved), 0);
      },
      retrySave() {
        getQueue().retry();
      },
    };
  }, [getQueue, listings, update]);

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
