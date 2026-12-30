"use client";

import { RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { useDeals } from "@/components/app/deals-provider";
import { SourceLinks } from "@/components/app/source-links";
import { ValueField } from "@/components/app/value-field";
import { Button } from "@/components/ui/button";
import {
  HOUSE_ESTIMATE_KEYS, HOUSE_FIELDS, HOUSE_KEYS, SETTING_FIELDS, settingKeyFor, type CostKey, type Deal, type HouseKey,
} from "@/lib/deal";
import { originalName } from "./explain";

export const fieldId = (key: HouseKey) => `field-${key}`;

/** Keeps a focused control clear of the site header, the summary strip and the phone navigation. */
const FIELD_CLASS =
  "-mx-3 rounded-lg px-3 py-2 focus-within:bg-muted/60 [&_button]:scroll-mt-40 [&_button]:scroll-mb-24 [&_input]:scroll-mt-40 [&_input]:scroll-mb-24";

function HouseField({ deal, houseKey, children }: { deal: Deal; houseKey: HouseKey; children?: React.ReactNode }) {
  const { setHouseValue, resetHouse } = useDeals();
  const { value, original, originalSource, source } = deal.resolved.details[houseKey];
  const { id } = deal.listing;
  return (
    <div id={fieldId(houseKey)} className={FIELD_CLASS}>
      <ValueField
        field={HOUSE_FIELDS[houseKey]}
        value={value}
        original={original}
        originalName={originalName[originalSource]}
        changed={source === "house"}
        onChange={(next) => setHouseValue(id, houseKey, next)}
        onReset={() => resetHouse(id, houseKey)}
      >
        {value === null && (
          <p className="text-sm font-medium text-check">This value is missing. Enter your own to score the house.</p>
        )}
        {children}
      </ValueField>
    </div>
  );
}

export function Estimates({ deal }: { deal: Deal }) {
  const { resetHouse } = useDeals();
  const heading = useRef<HTMLHeadingElement>(null);
  const [wasReset, setWasReset] = useState(false);
  const count = HOUSE_KEYS.filter((key) => deal.resolved.details[key].source === "house").length;

  return (
    <section aria-labelledby="estimates-title" className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 id="estimates-title" ref={heading} tabIndex={-1} className="scroll-mt-40 text-lg font-semibold outline-none">
        Your estimates
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">These start from the listing. Changes here only affect this house.</p>
      {count > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 rounded-lg bg-changed-soft py-1 pr-1 pl-3 text-sm text-changed">
          <span className="font-medium">
            {count} {count === 1 ? "value" : "values"} changed on this house
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="hover:bg-card"
            onClick={() => {
              resetHouse(deal.listing.id);
              setWasReset(true);
              // The button is about to disappear, so give the keyboard somewhere to be.
              heading.current?.focus({ preventScroll: true });
            }}
          >
            <RotateCcw aria-hidden /> Reset this house
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {wasReset && count === 0 ? "Every value on this house is back to where it started." : ""}
      </p>
      <div className="mt-3 grid items-start gap-x-16 gap-y-2 md:grid-cols-2">
        {HOUSE_ESTIMATE_KEYS.map((key) => (
          <HouseField key={key} deal={deal} houseKey={key} />
        ))}
      </div>
    </section>
  );
}

const COST_GROUPS: { title: string; keys: CostKey[] }[] = [
  { title: "Used for both", keys: ["buyingRate", "taxRate", "insurance"] },
  { title: "Used for the flip", keys: ["holdingMonths", "sellingRate", "monthlyUtilities"] },
  { title: "Used for the rental", keys: ["vacancyRate", "managementRate", "maintenanceRate"] },
];

export function AssumedCosts({ deal }: { deal: Deal }) {
  return (
    <section aria-labelledby="costs-title" className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 id="costs-title" className="text-lg font-semibold">
        Costs we assumed
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Averages, not quotes. Change one here and it changes for this house only. Tax and insurance figures are for ordinary homeowners, so yours
        may be higher.
      </p>
      <div className="mt-4 grid gap-x-10 gap-y-6 lg:grid-cols-3">
        {COST_GROUPS.map(({ title, keys }) => (
          <div key={title}>
            <h3 className="border-b pb-2 font-semibold">{title}</h3>
            <div className="mt-2 space-y-2">
              {keys.map((key) => (
                <HouseField key={key} deal={deal} houseKey={key}>
                  <CostSource deal={deal} costKey={key} />
                </HouseField>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function CostSource({ deal, costKey }: { deal: Deal; costKey: CostKey }) {
  const { originalSource } = deal.resolved.details[costKey];
  const settingKey = settingKeyFor(costKey, deal.listing.state);
  if (settingKey === null) return null;
  if (originalSource === "settings") return <p className="text-sm text-muted-foreground">From your settings</p>;
  return <SourceLinks sources={SETTING_FIELDS[settingKey].sources} />;
}
