"use client";

import { Info, Pencil, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDeals } from "@/components/app/deals-provider";
import { Disclosure, DisclosureGroup } from "@/components/app/disclosure";
import { SIDE_TEXT } from "@/components/app/side-text";
import { SourceList } from "@/components/app/source-links";
import { PageHeader, ReturnNote } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resolveSetting, SETTING_FIELDS, SIDES, STATE_NAMES, STATES, type SettingKey, type SettingsChanges, type Side } from "@/lib/deal";
import { inputText } from "@/lib/field-text";
import { COST_GROUPS, countChanged, CURVE_KEYS, SCORING_KEYS, SHOWN_KEYS, STATE_KEYS, stateKeys, TARGET_KEYS, TYPICAL_KEYS, WARNING_KEYS } from "./groups";
import { CurveLock } from "./curve-lock";
import { ScoreCurves } from "./score-curves";
import { SettingRow, SettingRows } from "./setting-row";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-1.5 text-sm font-semibold text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** What a closed row says: how many were changed, or the values themselves. */
function Summary({ keys, text }: { keys: readonly SettingKey[]; text?: string }) {
  const { settings } = useDeals();
  const changed = countChanged(settings, keys);
  if (changed > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-changed">
        <Pencil aria-hidden className="size-3.5" /> {changed} changed
      </span>
    );
  }
  const values = keys.map((key) => {
    const field = SETTING_FIELDS[key];
    return inputText(field, resolveSetting(key, settings).value) + (field.unit === "months" ? " mo" : "");
  });
  return text ?? values.join(" · ");
}

/** A link such as /settings#scoring opens the row it points to. */
function useOpenFromAddress() {
  useEffect(() => {
    const open = () => {
      const row = document.getElementById(window.location.hash.slice(1));
      if (!(row instanceof HTMLDetailsElement)) return;
      row.open = true;
      row.scrollIntoView();
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
}

function StateFields() {
  const { settings } = useDeals();
  return (
    <>
      <p className="mb-2 max-w-prose text-sm text-muted-foreground">
        Averages for people who live in their own home, so yours may be higher. Investors usually miss the homeowner tax breaks, and an empty house
        under repair often costs more to insure. Rates also vary by city.
      </p>
      <Tabs defaultValue={STATES[0]}>
        <TabsList aria-label="State" className="w-full sm:w-fit">
          {STATES.map((state) => (
            <TabsTrigger key={state} value={state} className="px-1 sm:px-4">
              <span aria-hidden className="sm:hidden">
                {state}
              </span>
              <span className="sr-only sm:not-sr-only">{STATE_NAMES[state]}</span>
              {countChanged(settings, stateKeys(state)) > 0 && (
                <>
                  <Pencil aria-hidden className="size-3.5! text-changed" />
                  <span className="sr-only">, changed</span>
                </>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        {STATES.map((state) => (
          <TabsContent key={state} value={state} className="text-base">
            <SettingRows keys={stateKeys(state)} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

function WarningFields() {
  const { settings } = useDeals();
  const value = (key: SettingKey) => resolveSetting(key, settings).value;
  return (
    <>
      <p className="mb-1 max-w-prose text-sm text-muted-foreground">
        Your minimum decides what qualifies. A warning level only decides when a very high return gets a flag to double-check it. It never changes
        a return, the ranking or what qualifies.
      </p>
      <div className="divide-y">
        {SIDES.map((side: Side) => (
          <SettingRow key={side} name={`${side}Warning`}>
            {value(`${side}Warning`) < value(`${side}Target`) && (
              <p className="mb-1 flex gap-1.5 text-sm text-muted-foreground">
                <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
                This is under your {SIDE_TEXT[side].minimum}, so almost every {side} that qualifies will get this flag.
              </p>
            )}
          </SettingRow>
        ))}
      </div>
    </>
  );
}

function RestoreDefaults() {
  const { settings, setSetting, resetSettings } = useDeals();
  const [undo, setUndo] = useState<SettingsChanges | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const changed = countChanged(settings);
  return (
    <>
      <p className="max-w-prose text-sm text-muted-foreground">
        Puts every value on this page back to our default. Changes you made on a single house stay.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          ref={button}
          variant="outline"
          className="bg-card data-disabled:opacity-50"
          disabled={changed === 0}
          focusableWhenDisabled
          onClick={() => {
            setUndo(settings);
            resetSettings();
          }}
        >
          <RotateCcw aria-hidden /> Restore all defaults
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {changed > 0 ? `${changed} changed` : undo ? "Everything is back to our defaults." : "Nothing changed yet."}
        </p>
        {changed === 0 && undo && (
          <Button
            variant="link"
            className="px-1"
            onClick={() => {
              for (const [key, value] of Object.entries(undo)) setSetting(key as SettingKey, value);
              setUndo(null);
              button.current?.focus();
            }}
          >
            Undo
          </Button>
        )}
      </div>
    </>
  );
}

export function SettingsPage() {
  const { deals, settings } = useDeals();
  useOpenFromAddress();
  const available = deals.filter((deal) => deal.listing.status !== "Pending");
  const qualified = available.filter((deal) => deal.qualified).length;
  const value = (key: SettingKey) => resolveSetting(key, settings).value;
  const curves = { flip: value("flipCurve"), rental: value("rentalCurve") };
  // Not saved, so the curves are locked again the next time this page opens.
  const [locked, setLocked] = useState(true);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings">
        <p className="text-sm">For every house. A change you make on one house beats the value here.</p>
      </PageHeader>

      <div className="space-y-5">
        <Section id="criteria" title="Investment criteria">
          <div className="rounded-xl border bg-card px-4">
            <SettingRows keys={TARGET_KEYS} />
            <p role="status" className="border-t py-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                {qualified} of {available.length}
              </span>{" "}
              available houses qualify.
            </p>
          </div>
        </Section>

        <Section id="assumptions" title="Financial assumptions">
          <DisclosureGroup>
            {COST_GROUPS.map(({ title, keys }) => (
              <Disclosure key={title} title={title} summary={<Summary keys={keys} />}>
                <SettingRows keys={keys} />
              </Disclosure>
            ))}
            <Disclosure title="Taxes and insurance" summary={<Summary keys={STATE_KEYS} text="By state" />}>
              <StateFields />
            </Disclosure>
          </DisclosureGroup>
        </Section>

        <Section id="advanced" title="Advanced">
          <DisclosureGroup>
            <Disclosure id="warnings" title="Warning levels" summary={<Summary keys={WARNING_KEYS} />}>
              <WarningFields />
            </Disclosure>
            <Disclosure title="Market benchmarks" summary={<Summary keys={TYPICAL_KEYS} />}>
              <p className="mb-1 max-w-prose text-sm text-muted-foreground">
                What investors usually make. Used only for the market score on each house&apos;s page. They never change the ranking.
              </p>
              <SettingRows keys={TYPICAL_KEYS} />
            </Disclosure>
            <Disclosure id="scoring" title="Scoring model" summary={<Summary keys={[...CURVE_KEYS, ...SCORING_KEYS]} text={`${curves.flip} · ${curves.rental} ${locked ? "locked" : "unlocked"}`} />}>
              <p className="mb-2 max-w-prose text-sm text-muted-foreground">
                Scores only decide the order of the list. They never change a profit, a return or what qualifies.
              </p>
              <ScoreCurves minimums={{ flip: value("flipTarget"), rental: value("rentalTarget") }} curves={curves} />
              <CurveLock locked={locked} onChange={setLocked} />
              <SettingRows keys={SCORING_KEYS} />
            </Disclosure>
            <Disclosure title="Data sources and methods" summary="Every source">
              <ReturnNote className="mb-1 max-w-prose text-sm text-muted-foreground" />
              <p className="mb-2 max-w-prose text-sm text-muted-foreground">
                Mostly averages we looked up. &quot;Our assumption&quot; means there is no source. Profit is before income tax and before any loan.
              </p>
              <SourceList keys={SHOWN_KEYS} />
            </Disclosure>
            <Disclosure title="Restore defaults" summary={countChanged(settings) > 0 ? `${countChanged(settings)} changed` : "Nothing changed"}>
              <RestoreDefaults />
            </Disclosure>
          </DisclosureGroup>
        </Section>
      </div>
    </div>
  );
}
