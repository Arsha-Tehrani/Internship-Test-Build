"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { TargetBar } from "@/components/app/score";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMoney, formatPercent, formatScore, type Deal, type HouseKey } from "@/lib/deal";
import {
  breakEven, flipLines, marketScoreNote, mostYouCanPay, rentalLines, targetText, whyNoScore, yearsToEqualFlip,
  type Line, type Side,
} from "./explain";
import { Profit } from "@/components/app/profit";

type OnEdit = (key: HouseKey) => void;

export function Results({ deal, onEdit }: { deal: Deal; onEdit: OnEdit }) {
  return (
    <section aria-labelledby="results-title" className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 id="results-title" className="text-lg font-semibold">
        Where the numbers come from
      </h2>
      <Tabs defaultValue="flip" className="mt-3">
        <TabsList className="w-full sm:w-80">
          <TabsTrigger value="flip">Flip</TabsTrigger>
          <TabsTrigger value="rental">Rental</TabsTrigger>
        </TabsList>
        <TabsContent value="flip" className="pt-2">
          <FlipTab deal={deal} onEdit={onEdit} />
        </TabsContent>
        <TabsContent value="rental" className="pt-2">
          <RentalTab deal={deal} onEdit={onEdit} />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function FlipTab({ deal, onEdit }: { deal: Deal; onEdit: OnEdit }) {
  const { flip } = deal.result;
  const lines = flipLines(deal);
  if (!flip || !lines) return <NeedsData deal={deal} side="flip" />;
  return (
    <Columns>
      <table className="w-full text-base">
        <caption className="sr-only">Flip: from resale value to profit</caption>
        <tbody>
          <LineRow line={lines.top} onEdit={onEdit} />
          {lines.costs.map((line) => (
            <LineRow key={line.label} line={line} onEdit={onEdit} minus />
          ))}
          {lines.cash.map((line) => (
            <LineRow key={line.label} line={line} onEdit={onEdit} minus />
          ))}
          <TotalRow label="Total cash in" note="Price, repairs, buying and holding costs" amount={formatMoney(flip.cashIn)} />
          <ProfitRow label="Flip" note="Resale value, less selling costs and cash in" profit={flip.profit} />
        </tbody>
      </table>
      <div>
        <dl className="mt-4 divide-y border-t lg:mt-0 lg:border-t-0">
          <ReturnAndScore deal={deal} side="flip" />
          <Measure label="Most you can pay" {...mostYouCanPay(deal, "flip")} />
        </dl>
        <Notes>
          <li>The flip return covers the whole project, not one year.</li>
          <li>Profit is before income tax and before any loan.</li>
        </Notes>
      </div>
    </Columns>
  );
}

function RentalTab({ deal, onEdit }: { deal: Deal; onEdit: OnEdit }) {
  const { rental } = deal.result;
  const lines = rentalLines(deal);
  if (!rental || !lines) return <NeedsData deal={deal} side="rental" />;
  return (
    <Columns>
      <div>
        <table className="w-full text-base">
          <caption className="sr-only">Rental: from yearly rent to yearly profit</caption>
          <tbody>
            <LineRow line={lines.top} onEdit={onEdit} />
            {lines.costs.map((line) => (
              <LineRow key={line.label} line={line} onEdit={onEdit} minus />
            ))}
            <ProfitRow label="Yearly rental" note="Rent, less every cost above" profit={rental.profit} />
          </tbody>
        </table>
        <h3 className="mt-5 text-base font-semibold">Cash you put in</h3>
        <table className="w-full text-base">
          <caption className="sr-only">Rental: cash in</caption>
          <tbody>
            {lines.cash.map((line) => (
              <LineRow key={line.label} line={line} onEdit={onEdit} />
            ))}
            <TotalRow label="Total cash in" note="Price, repairs and buying costs" amount={formatMoney(rental.cashIn)} />
          </tbody>
        </table>
      </div>
      <div>
        <dl className="mt-4 divide-y border-t lg:mt-0 lg:border-t-0">
          <ReturnAndScore deal={deal} side="rental" />
          <Measure label="Years to break even" {...breakEven(deal)} />
          <Measure label="Years of rent to equal the flip profit" {...yearsToEqualFlip(deal)} />
          <Measure label="Most you can pay" {...mostYouCanPay(deal, "rental")} />
        </dl>
        <Notes>
          <li>The rental return is per year. It leaves out the value of the house you still own.</li>
          <li>Profit is before income tax and before any loan.</li>
        </Notes>
      </div>
    </Columns>
  );
}

/** The sum on the left, what it adds up to on the right. One after the other on a phone. */
function Columns({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="mb-1 text-sm text-muted-foreground">Tap any line to change what is behind it.</p>
      <div className="grid items-start lg:grid-cols-2 lg:gap-x-12">{children}</div>
    </>
  );
}

function NeedsData({ deal, side }: { deal: Deal; side: Side }) {
  return (
    <div className="rounded-lg bg-muted p-4 text-base">
      <h3 className="font-semibold">Needs data</h3>
      <p className="mt-1">
        We can&apos;t work out the {side}. {whyNoScore(deal, side)} Add it with the sliders and the {side} will be scored right away.
      </p>
    </div>
  );
}

/** The whole left side is a button, so there is a big target that leads to the slider behind the number. */
function LineRow({ line, onEdit, minus }: { line: Line; onEdit: OnEdit; minus?: boolean }) {
  return (
    <tr className="border-b">
      <th scope="row" className="py-0.5 text-left font-normal">
        <button
          type="button"
          onClick={() => onEdit(line.edit)}
          className="-mx-2 flex min-h-12 w-[calc(100%+0.5rem)] items-center rounded-lg px-2 py-1 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span>
            <span className="block">{line.label}</span>
            <span className="block text-sm text-muted-foreground">
              <span className="underline decoration-dotted underline-offset-4">{line.basis}</span>
              {line.adjusted && (
                <span className="font-medium text-changed">
                  <Pencil aria-hidden className="mr-0.5 ml-1.5 inline size-3" />
                  Adjusted
                </span>
              )}
            </span>
            <span className="sr-only">, change</span>
          </span>
        </button>
      </th>
      <td className="pl-3 text-right tabular-nums">{formatMoney(minus ? -line.amount : line.amount)}</td>
    </tr>
  );
}

function TotalRow({ label, note, amount }: { label: string; note: string; amount: string }) {
  return (
    <tr>
      <th scope="row" className="py-2 text-left font-medium">
        {label}
        <span className="block text-sm font-normal text-muted-foreground">{note}</span>
      </th>
      <td className="pl-3 text-right font-medium tabular-nums">{amount}</td>
    </tr>
  );
}

function ProfitRow({ label, note, profit }: { label: string; note: string; profit: number }) {
  const loss = Math.round(profit) < 0;
  return (
    <tr className="border-t-2 border-foreground">
      <th scope="row" className="py-2.5 text-left text-lg font-semibold">
        {label} {loss ? "loss" : "profit"}
        <span className="block text-sm font-normal text-muted-foreground">{note}</span>
      </th>
      <td className="pl-3 text-right text-xl font-semibold">
        <Profit value={profit} />
      </td>
    </tr>
  );
}

function ReturnAndScore({ deal, side }: { deal: Deal; side: Side }) {
  const result = deal.result[side];
  if (!result) return null;
  const name = side === "flip" ? "Flip" : "Rental";
  if (result.return === null) return <Measure label={`${name} return`} value="Not available" note={whyNoScore(deal, side)} />;
  const target = targetText(deal.resolved.inputs, side);
  const meets = result.score !== null && result.score >= 50;
  return (
    <>
      <Measure
        label={side === "flip" ? "Return" : "Return each year"}
        value={formatPercent(result.return)}
        bad={result.return < 0}
        note={`${formatMoney(Math.abs(result.profit))} ${result.profit < 0 ? "loss" : "profit"} divided by ${formatMoney(result.cashIn)} cash in.`}
      />
      <Measure
        label={`${name} score`}
        value={formatScore(result.score)}
        note={
          <>
            {meets ? "Meets" : "Misses"} your {target} target. The mark in the middle is 50, your target.
            <Link
              href="/settings"
              className="flex min-h-11 w-fit items-center rounded text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              Change targets in Settings
            </Link>
          </>
        }
      >
        <TargetBar name={name} score={result.score} className="mt-3 mb-2" />
      </Measure>
      <Measure label="Market score" value={formatScore(result.marketScore)} note={marketScoreNote(deal, side)} />
    </>
  );
}

function Measure({ label, value, note, bad, children }: {
  label: string; value: string; note: React.ReactNode; bad?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className="py-3">
      <div className="flex items-baseline justify-between gap-4 text-base">
        <dt className="font-medium">{label}</dt>
        <dd className={`shrink-0 text-lg font-semibold tabular-nums ${bad ? "text-destructive" : ""}`}>{value}</dd>
      </div>
      {children && <dd>{children}</dd>}
      <dd className="max-w-prose text-sm text-muted-foreground">{note}</dd>
    </div>
  );
}

function Notes({ children }: { children: React.ReactNode }) {
  return <ul className="mt-2 list-disc space-y-1 rounded-lg bg-muted py-3 pr-4 pl-8 text-sm">{children}</ul>;
}
