"use client";

import { Lock, Pencil, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { useDeals } from "@/components/app/deals-provider";
import { SourceLinks } from "@/components/app/source-links";
import { PageHeader, ReturnNote } from "@/components/app/states";
import { ValueField } from "@/components/app/value-field";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatScore, P_FLIP, P_RENTAL, resolveSetting, scoreReturn, SETTING_FIELDS, STATE_NAMES, STATES,
  type SettingKey, type SettingsChanges,
} from "@/lib/deal";
import { cn } from "@/lib/utils";
import { COST_GROUPS, countChanged, stateKeys, TARGET_KEYS, TYPICAL_KEYS } from "./groups";

const SECTIONS = [
  { id: "targets", title: "Your targets" },
  { id: "costs", title: "Costs" },
  { id: "states", title: "Tax and insurance" },
  { id: "typicals", title: "National typicals" },
  { id: "fixed", title: "Fixed values" },
] as const;

function Section({ id, children, intro }: { id: (typeof SECTIONS)[number]["id"]; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-2 space-y-3">
      <div className="max-w-prose space-y-1">
        <h2 id={`${id}-title`} className="text-xl font-semibold tracking-tight">
          {SECTIONS.find((section) => section.id === id)?.title}
        </h2>
        <div className="space-y-1 text-muted-foreground">{intro}</div>
      </div>
      {children}
    </section>
  );
}

function SettingField({ name }: { name: SettingKey }) {
  const { settings, setSetting, resetSettings } = useDeals();
  const field = SETTING_FIELDS[name];
  const { value, source } = resolveSetting(name, settings);
  return (
    <ValueField
      field={field}
      value={value}
      original={field.value}
      originalName="Default"
      changed={source === "settings"}
      onChange={(next) => setSetting(name, next)}
      onReset={() => resetSettings([name])}
      className="py-4"
    >
      {field.note && <p className="text-sm text-muted-foreground">{field.note}</p>}
      <SourceLinks sources={field.sources} />
    </ValueField>
  );
}

const GRID = "grid gap-x-12 divide-y rounded-xl border bg-card px-4 md:grid-cols-2 md:divide-y-0 md:px-6 md:py-2";

/** One column with lines between on a phone, side by side on a wide screen. */
function Fields({ keys }: { keys: readonly SettingKey[] }) {
  return (
    <div className={cn(GRID, keys.length === 3 && "lg:grid-cols-3")}>
      {keys.map((key) => (
        <SettingField key={key} name={key} />
      ))}
    </div>
  );
}

function ResetAll() {
  const { settings, setSetting, resetSettings } = useDeals();
  const [undo, setUndo] = useState<SettingsChanges | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const changed = countChanged(settings);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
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
        <RotateCcw aria-hidden /> Reset everything on this page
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
  );
}

function StateFields() {
  const { settings } = useDeals();
  return (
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
          <Fields keys={stateKeys(state)} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

const FIXED = [
  {
    name: "Flip score curve", p: P_FLIP,
    why: "Flip returns vary a lot from house to house, so the score climbs slowly and leaves room to tell a good flip from a great one.",
  },
  {
    name: "Rental score curve", p: P_RENTAL,
    why: "Rental returns sit close together, so a small difference moves the score a lot.",
  },
];

function FixedValues() {
  return (
    <div className={GRID}>
      {FIXED.map(({ name, p, why }) => (
        <div key={name} className="space-y-2 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-medium">{name}</h3>
            <p className="flex items-center gap-1.5 font-medium tabular-nums">
              <Lock aria-hidden className="size-3.5 text-muted-foreground" />
              <span className="sr-only">Fixed at </span>
              {p}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">{why}</p>
          <dl className="grid grid-cols-3 gap-2 text-sm">
            {([["Half your target", 0.5], ["On target", 1], ["Double", 2]] as const).map(([label, ratio]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium">scores {formatScore(scoreReturn(ratio, 1, p))}</dd>
              </div>
            ))}
          </dl>
          <SourceLinks sources={[]} />
        </div>
      ))}
    </div>
  );
}

export function SettingsPage() {
  const { deals } = useDeals();
  const meeting = deals.filter((deal) => deal.result.meetsATarget).length;

  return (
    <>
      <PageHeader title="Settings">
        <p>These numbers go into every house, and the ranking updates as you change them. A change you make on a house beats the one here.</p>
      </PageHeader>

      <div className="space-y-10">
        <div className="space-y-4">
          <ResetAll />
          <nav aria-label="On this page">
            <ul className="flex flex-wrap gap-x-5">
              {SECTIONS.map(({ id, title }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="flex min-h-11 min-w-11 items-center rounded text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Section
          id="targets"
          intro={
            <>
              <ReturnNote />
              <p className="text-sm">
                <strong className="font-medium text-foreground">Score</strong> turns a return into a number up to 99. 50 means it meets your
                target.
              </p>
              <p className="text-sm">
                Right now {meeting} of {deals.length} houses meet at least one target.
              </p>
            </>
          }
        >
          <Fields keys={TARGET_KEYS} />
        </Section>

        <Section id="costs" intro={<p>Mostly averages we looked up. Change one if you know your own number.</p>}>
          {COST_GROUPS.map(({ title, keys }) => (
            <div key={title} className="space-y-2">
              <h3 className="font-semibold">{title}</h3>
              <Fields keys={keys} />
            </div>
          ))}
        </Section>

        <Section
          id="states"
          intro={
            <>
              <p>Pick a state to see its numbers.</p>
              <p className="text-sm">
                These are averages for people who live in their own home, so your costs may be higher. Investors usually miss the tax breaks
                homeowners get, and an empty house under repair often costs more to insure. Tax is worked out on the purchase price. Rates
                also vary by city and county.
              </p>
            </>
          }
        >
          <StateFields />
        </Section>

        <Section
          id="typicals"
          intro={
            <p>
              What investors usually make. Used only for the market score on each house&apos;s page, which compares a house with these
              instead of your targets. They never change the ranking.
            </p>
          }
        >
          <Fields keys={TYPICAL_KEYS} />
        </Section>

        <Section
          id="fixed"
          intro={<p>These set how fast a score moves as a return gets further from your target. You can&apos;t change them, so scores always mean the same thing.</p>}
        >
          <FixedValues />
        </Section>
      </div>
    </>
  );
}
