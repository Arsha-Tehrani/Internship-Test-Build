import {
  evaluateListing, fitsCash, HOUSE_KEYS, rankDeals, SIDES, type Deal, type HouseChanges, type HouseKey, type RankedDeal, type SettingsChanges,
} from "@/lib/deal";
import { houseSave } from "@/lib/data/changes";

// Absent keys follow the applied property, null explicitly removes an override.
export type Draft = Partial<Record<HouseKey, number | null>>;

export function updateDraft(applied: Deal, draft: Draft, key: HouseKey, value: number | null): Draft {
  const field = applied.resolved.details[key];
  const next = { ...draft };
  const override = value === field.original ? null : value;
  if (override === (field.source === "house" ? field.value : null)) delete next[key];
  else next[key] = override;
  return next;
}

export function resetDraft(applied: Deal): Draft {
  const draft: Draft = {};
  for (const key of HOUSE_KEYS) {
    if (applied.resolved.details[key].source === "house") draft[key] = null;
  }
  return draft;
}

export function analysisHref(id: string, maxCash: number | null) {
  return `/house/${id}${maxCash === null ? "" : `?cash=${maxCash}`}`;
}

export function rankForDetail(property: Deal, deals: RankedDeal[], maxCash: number | null): RankedDeal {
  const id = property.listing.id;
  const ranked = rankDeals(deals.map((deal) => deal.listing.id === id ? property : deal), { strategy: "both", maxCash });
  // The list omits properties without a usable strategy. Keep the editor available.
  return ranked.find((deal) => deal.listing.id === id) ?? {
    ...property, rank: null, score: null, side: null, stronger: false, qualified: false,
    overCash: SIDES.filter((side) => {
      const outcome = property.result[side];
      return outcome !== null && !fitsCash(outcome.cashIn, maxCash);
    }),
  };
}

export function previewDraft(applied: RankedDeal, deals: RankedDeal[], settings: SettingsChanges, draft: Draft, maxCash: number | null = null) {
  const changes: HouseChanges = {};
  for (const key of HOUSE_KEYS) {
    const field = applied.resolved.details[key];
    const value = draft[key] === undefined ? (field.source === "house" ? field.value : null) : draft[key];
    if (value != null) changes[key] = value;
  }
  const valid = houseSave.safeParse({ changes, editedAt: Date.now() }).success;
  const preview = valid && Object.keys(draft).length ? evaluateListing(applied.listing, settings, changes) : applied;
  const deal = preview === applied && maxCash === null ? applied : rankForDetail(preview, deals, maxCash);
  return { deal, changes, valid };
}
