"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { SourceLinks } from "@/components/app/source-links";
import { ValueField } from "@/components/app/value-field";
import { Button } from "@/components/ui/button";
import {
  formatPercent, geographyFor, HOUSE_ESTIMATE_KEYS, HOUSE_FIELDS, SETTING_FIELDS, type Deal, type HouseKey,
} from "@/lib/deal";
import { fieldText } from "@/lib/field-text";
import type { Draft } from "./draft";

interface EditProps {
  revision: number;
  deal: Deal;
  applied: Deal;
  draft: Draft;
  onChange(key: HouseKey, value: number | null): void;
  onInvalid(key: HouseKey, invalid: boolean): void;
  onTouch(key: HouseKey): void;
}

const groups: { title: string; keys: readonly HouseKey[] }[] = [
  { title: "Property estimates", keys: HOUSE_ESTIMATE_KEYS },
  { title: "Transaction costs", keys: ["buyingRate", "sellingRate"] },
  { title: "Holding costs", keys: ["holdingMonths", "monthlyUtilities", "taxRate", "insurance"] },
  { title: "Rental expenses", keys: ["vacancyRate", "managementRate", "maintenanceRate"] },
];

export function HouseField({ revision, deal, applied, draft, houseKey, onChange, onInvalid, onTouch }: EditProps & { houseKey: HouseKey }) {
  const { value, original, originalSource, source } = deal.resolved.details[houseKey];
  const field = HOUSE_FIELDS[houseKey];
  const geo = houseKey === "taxRate" || houseKey === "insurance" ? geographyFor(deal.listing, houseKey) : null;
  const inherited = originalSource === "listing" ? houseKey === "price" ? "Asking price" : "Listing"
    : originalSource === "settings" ? "Your settings" : geo ? geo.area + " estimate" : "Default";
  const changed = draft[houseKey] !== undefined;
  const setting = houseKey in SETTING_FIELDS ? SETTING_FIELDS[houseKey as keyof typeof SETTING_FIELDS] : null;
  return (
    <div id={`field-${houseKey}`} className="-mx-2 min-w-0 rounded-lg p-2 focus-within:bg-muted/60 [&_input]:scroll-mt-36 [&_input]:scroll-mb-12"
      onFocus={() => onTouch(houseKey)}>
      <ValueField
        key={revision}
        field={field}
        value={value}
        original={original}
        originalName={inherited}
        changed={source === "house"}
        onChange={(next) => onChange(houseKey, next)}
        onReset={() => onChange(houseKey, null)}
        onInvalidChange={(invalid) => onInvalid(houseKey, invalid)}
      >
        <p className="text-sm text-muted-foreground">
          {changed ? (
            <><strong className="font-medium text-primary">{draft[houseKey] === null ? "Unsaved reset" : "Unsaved change"}</strong>
              {" · Applied "}{fieldText(field, applied.resolved.details[houseKey].value)}</>
          ) : source === "house" ? "Applied adjustment" : null}
          {source !== "house" && <>{changed && " · "}{inherited} · {fieldText(field, original)}</>}
        </p>
        {value === null && <p className="text-sm text-check">Enter a value to calculate returns.</p>}
      </ValueField>
      {geo && originalSource !== "settings" ? (
          <details className="text-sm text-muted-foreground">
            <summary className="min-h-11 cursor-pointer py-3">{geo.area} · {geo.source}, {geo.year}</summary>
            {geo.basis} <a href={geo.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-primary underline">View source</a>
          </details>
        ) : setting && originalSource === "default" && <SourceLinks sources={setting.sources} />}
    </div>
  );
}

export function Estimates({ reset, invalid, editing, ...props }: EditProps & { editing: HouseKey | null; reset(): void; invalid: boolean }) {
  return (
    <div className="divide-y rounded-xl border bg-card px-4 sm:px-6 [&_summary]:scroll-mt-36 [&_a]:scroll-mt-36">
      <div className="flex flex-wrap items-center justify-between gap-2 py-3">
        <p className="max-w-prose text-sm text-muted-foreground">Changes affect this property only. Reset previews the listing and current inherited values.</p>
        <Button variant="outline" disabled={!props.deal.resolved.adjusted && !invalid} onClick={reset}>
          <RotateCcw aria-hidden /> Reset property
        </Button>
      </div>
      {groups.map(({ title, keys }) => (
        <section key={title} className="py-4">
          <h2 className="font-semibold">{title}</h2>
          <div className="mt-2 grid items-start gap-x-12 gap-y-3 md:grid-cols-2">
            {keys.map((key) => key !== editing && <HouseField key={key} {...props} houseKey={key} />)}
          </div>
        </section>
      ))}
      <section className="py-4">
        <h2 className="font-semibold">Investment assumptions</h2>
        <p className="mt-1 text-sm text-muted-foreground">Inherited from Settings for all properties. These affect the recommendation only.</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {(["appreciation", "alternativeReturn", "tolerance"] as const).map((key) => {
            const value = props.deal.resolved.inputs[key];
            return (
              <div key={key}>
                <dt className="text-sm text-muted-foreground">{SETTING_FIELDS[key].label}</dt>
                <dd className="font-semibold">{key === "tolerance" && value !== null ? Number((value * 100).toFixed(4)) + " percentage points" : formatPercent(value)}</dd>
              </div>
            );
          })}
        </dl>
        <Link href="/settings#recommendation" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Edit in Settings</Link>
      </section>
    </div>
  );
}
