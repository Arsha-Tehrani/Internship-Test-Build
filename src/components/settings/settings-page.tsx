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
import { COST_GROUPS, countChanged, CURVE_KEYS, RECOMMENDATION_KEYS, SCORING_KEYS, SHOWN_KEYS, STATE_KEYS, stateKeys, TARGET_KEYS, TYPICAL_KEYS, WARNING_KEYS } from "./groups";
import { CurveLock } from "./curve-lock";
import { ScoreCurves } from "./score-curves";
import { SettingRow, SettingRows } from "./setting-row";

function Section({ id, title, compact, children }: { id: string; title: string; compact?: boolean; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={compact ? "sr-only" : "mb-1.5 text-sm font-semibold text-muted-foreground"}>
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
    const shown = inputText(field, resolveSetting(key, settings).value);
    return (key === "tolerance" ? shown.replace("%", " pp") : shown) + (field.unit === "months" ? " mo" : "");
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
        Changes apply to every property in the selected state unless you set a value on that property.
        We apply 2024 effective tax rates to the purchase price and use 2026 homeowners premiums.
        Local assessments, exemptions, landlord policies and renovation coverage can change actual costs.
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
        Restore the original settings for every property. Individual property changes and your shortlist stay intact.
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
        <p className="text-sm">Property edits override these settings.</p>
      </PageHeader>

      <div className="space-y-2 sm:space-y-3 max-sm:[&_summary]:min-h-11 max-sm:[&_summary]:py-1">
        <Section id="criteria" title="Investment minimums">
          <div className="rounded-xl border bg-card px-4">
            <p className="pt-3 text-sm text-muted-foreground">Minimums affect qualification and ranking.</p>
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
          </DisclosureGroup>
        </Section>

        <Section compact id="geography" title="Property costs by state">
          <DisclosureGroup>
            <Disclosure title="Taxes and insurance" summary={<Summary keys={STATE_KEYS} text="By state" />}>
              <StateFields />
            </Disclosure>
          </DisclosureGroup>
        </Section>

        <Section compact id="strategy" title="Strategy recommendation">
          <DisclosureGroup>
            <Disclosure id="recommendation" title="Strategy recommendation" summary={<Summary keys={RECOMMENDATION_KEYS} />}>
              <p className="mb-1 max-w-prose text-sm text-muted-foreground">
                These editable assumptions affect only the strategy recommendation. Returns, qualification, scores and ranking stay the same.
                Enter negative appreciation to model a decline. When both strategies qualify, a gap within the tolerance means both strategies are competitive.
              </p>
              <SettingRows keys={RECOMMENDATION_KEYS} />
            </Disclosure>
          </DisclosureGroup>
        </Section>

        <Section id="advanced" title="Advanced scoring and warnings">
          <DisclosureGroup>
            <Disclosure id="warnings" title="Warning levels" summary={<Summary keys={WARNING_KEYS} />}>
              <WarningFields />
            </Disclosure>
            <Disclosure title="Market benchmarks" summary={<Summary keys={TYPICAL_KEYS} />}>
              <p className="mb-1 max-w-prose text-sm text-muted-foreground">
                These reference returns are for market comparisons only. They have no effect on qualification or ranking.
              </p>
              <SettingRows keys={TYPICAL_KEYS} />
            </Disclosure>
            <Disclosure id="scoring" title="Scoring model" summary={<Summary keys={[...CURVE_KEYS, ...SCORING_KEYS]} text={`${curves.flip.toFixed(3)} · ${curves.rental.toFixed(3)} ${locked ? "locked" : "unlocked"}`} />}>
              <p className="mb-2 max-w-prose text-sm text-muted-foreground">
                Ranking gives each strategy’s normal score 80% weight and its combined downside score 20%.
                These weights express a preference for resilience. They do not predict how often a downturn will happen.
                Scores leave profits, returns and qualification unchanged.
              </p>
              <p className="mb-2 max-w-prose text-sm text-muted-foreground">
                Each strategy earns 50 base points at its minimum. With the default settings, a 35% flip ROI and a 12% annual rental return each earn 90 base points.
              </p>
              <ScoreCurves minimums={{ flip: value("flipTarget"), rental: value("rentalTarget") }} curves={curves} />
              <CurveLock locked={locked} onChange={setLocked} />
              <SettingRows keys={SCORING_KEYS} />
            </Disclosure>
          </DisclosureGroup>
        </Section>

        <Section compact id="methods" title="Reference">
          <DisclosureGroup>
            <Disclosure title="Data sources and methods" summary="Every source">
              <ReturnNote className="mb-1 max-w-prose text-sm text-muted-foreground" />
              <p className="mb-2 max-w-prose text-sm text-muted-foreground">
                We label modeling choices without a published source as &quot;Our assumption&quot;. The links below document the original defaults.
              </p>
              <SourceList keys={SHOWN_KEYS} />
            </Disclosure>
          </DisclosureGroup>
        </Section>

        <Section compact id="reset" title="Reset settings">
          <DisclosureGroup>
            <Disclosure title="Restore defaults" summary={countChanged(settings) > 0 ? `${countChanged(settings)} changed` : "Nothing changed"}>
              <RestoreDefaults />
            </Disclosure>
          </DisclosureGroup>
        </Section>
      </div>
    </div>
  );
}
