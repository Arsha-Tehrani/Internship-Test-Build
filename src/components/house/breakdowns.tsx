"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { Profit } from "@/components/app/profit";
import { SIDE_TEXT } from "@/components/app/side-text";
import { formatMoney, formatPercent, formatScore, SIDES, type RankedDeal, type Deal, type HouseKey } from "@/lib/deal";
import { breakEven, flipLines, marketScoreNote, rentalLines, targetText, whyNoScore, yearsToEqualFlip, type Line, type Side } from "./explain";

type OnEdit = (key: HouseKey) => void;

export function FlipBreakdown({ deal, onEdit }: { deal: Deal; onEdit?: OnEdit }) {
  const { flip } = deal.result;
  const lines = flipLines(deal);
  if (!flip || !lines) return <NeedsData deal={deal} side="flip" />;
  return (
    <Columns editable={!!onEdit}>
      <table className="w-full text-base">
        <caption className="sr-only">Flip: from resale value to profit</caption>
        <tbody>
          <LineRow line={lines.top} onEdit={onEdit} />
          {[...lines.costs, ...lines.cash].map((line) => (
            <LineRow key={line.label} line={line} onEdit={onEdit} minus />
          ))}
          <TotalRow label="Total cash in" note="Price, repairs, buying and holding costs" amount={formatMoney(flip.cashIn)} />
          <ProfitRow label="Flip" note="Resale value, less selling costs and cash in" profit={flip.profit} />
        </tbody>
      </table>
      <div>
        <dl>
          <ReturnMeasure deal={deal} side="flip" />
        </dl>
        <Notes>
          <li>The flip return covers the whole project, not one year.</li>
          <li>Profit is before income tax and before any loan.</li>
        </Notes>
      </div>
    </Columns>
  );
}

export function RentalBreakdown({ deal, onEdit }: { deal: Deal; onEdit?: OnEdit }) {
  const { rental } = deal.result;
  const lines = rentalLines(deal);
  if (!rental || !lines) return <NeedsData deal={deal} side="rental" />;
  return (
    <Columns editable={!!onEdit}>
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
        <h4 className="mt-4 font-semibold">Cash you put in</h4>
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
        <dl className="divide-y">
          <ReturnMeasure deal={deal} side="rental" />
          <Measure label="Years to break even" {...breakEven(deal)} />
          <Measure label="Years of rent to equal the flip profit" {...yearsToEqualFlip(deal)} />
        </dl>
        <Notes>
          <li>The rental return is per year. It leaves out the value of the house you still own.</li>
          <li>Profit is before income tax and before any loan.</li>
        </Notes>
      </div>
    </Columns>
  );
}

/** The score against a typical deal nationally, instead of against her minimum. */
export function MarketScores({ deal }: { deal: Deal }) {
  return (
    <dl className="grid gap-x-12 divide-y md:grid-cols-2 md:divide-y-0">
      {SIDES.map((side) => (
        <Measure key={side} label={`${SIDE_TEXT[side].name} market score`} value={formatScore(deal.result[side]?.marketScore)}
          note={deal.result[side]?.marketScore == null ? whyNoScore(deal, side) : marketScoreNote(deal, side)} />
      ))}
    </dl>
  );
}

const scoreText = (n: number | null) => n == null || !Number.isFinite(n) ? "–" : n.toFixed(2);

export function ScoreExplained({ deal }: { deal: RankedDeal }) {
  const { inputs } = deal.resolved;
  return (
    <div className="space-y-3 text-sm">
      <p>
        {deal.rank == null ? "Unranked" : `Rank #${deal.rank}`} · {deal.dataIssues.length > 0 ? "Verify the data first" : deal.qualified ? "Qualifies in this view" : "Does not qualify in this view"}.
        Qualifying properties come first, then higher scores. Your cash limit excludes unaffordable options.
      </p>
      <dl className="grid gap-x-10 md:grid-cols-2">
        {SIDES.map((side) => {
          const result = deal.result[side];
          const { name } = SIDE_TEXT[side];
          if (!result || result.score === null) return <Measure key={side} label={name} value="Needs data" note={whyNoScore(deal, side)} />;
          const status = deal.overCash.includes(side) ? "Over cash limit" : result.qualified ? "Meets minimum" : "Below minimum";
          return (
            <Measure key={side} label={`${name} adjusted`} value={scoreText(result.score)}
              note={`${status} · ${targetText(inputs, side)} required · exponent ${side === "flip" ? inputs.flipCurve : inputs.rentalCurve}`}>
              <div className="my-2 space-y-1 tabular-nums">
                <p>Normal · {formatPercent(result.return, 2)} → {scoreText(result.baseScore)} points</p>
                <p>Downside · {formatPercent(result.stressReturn, 2)} → {scoreText(result.stressScore)} points</p>
                <p className="font-medium">80% × {scoreText(result.baseScore)} + 20% × {scoreText(result.stressScore)} ≈ {scoreText(result.score)}</p>
              </div>
            </Measure>
          );
        })}
      </dl>
      <div className="rounded-lg bg-muted p-3">
        <p className="font-medium">Ranking score in this view · {scoreText(deal.score)}</p>
        <p>Single strategies use their adjusted score. Both uses the higher eligible score plus
          {" "}{inputs.k ?? "–"} × (100 − higher score) × lower score ÷ 100. A sole eligible strategy gets no bonus.</p>
        {!deal.overCash.length && <p>Combined house score · {scoreText(deal.result.houseScore)}</p>}
      </div>
      <p>Only the unrounded normal return determines whether a strategy meets its minimum.
        The downside weight rewards resilience. The 20% weight does not estimate how likely the downside is.
        A qualifying score can fall below 50, and a backup bonus can lift two near misses above 50.</p>
      <p className="text-muted-foreground">
        Each positive return scores 100 × (1 − 0.5 ^ ((return ÷ minimum) ^ exponent)). Zero and negative returns score zero.
        The recommendation compares annual uses of sale proceeds, so it can favor the lower-scoring strategy.
      </p>
      <Link className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4" href="/settings#scoring">
        See the score curves in Settings
      </Link>
    </div>
  );
}

/** The sum on the left, what it adds up to on the right. One after the other on a phone. */
function Columns({ children, editable }: { editable: boolean; children: React.ReactNode }) {
  return (
    <>
      {editable && <p className="mb-1 text-sm text-muted-foreground">Select a line to edit its assumption.</p>}
      <div className="grid items-start gap-y-2 lg:grid-cols-2 lg:gap-x-12">{children}</div>
    </>
  );
}

function NeedsData({ deal, side }: { deal: Deal; side: Side }) {
  return (
    <p className="rounded-lg bg-muted p-3">
      We can&apos;t work out the {side}. {whyNoScore(deal, side)} Check the Assumptions tab.
    </p>
  );
}

/** The whole left side is a button, so there is a big target that leads to the slider behind the number. */
function LineRow({ line, onEdit, minus }: { line: Line; onEdit?: OnEdit; minus?: boolean }) {
  return (
    <tr className="border-b">
      <th scope="row" className="py-0.5 text-left font-normal">
        <button
          type="button"
          disabled={!onEdit}
          onClick={() => onEdit?.(line.edit)}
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
            {onEdit && <span className="sr-only">, change</span>}
          </span>
        </button>
      </th>
      <td className="pl-3 text-right whitespace-nowrap tabular-nums">{formatMoney(minus ? -line.amount : line.amount)}</td>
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
      <td className="pl-3 text-right font-medium whitespace-nowrap tabular-nums">{amount}</td>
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
      <td className="pl-3 text-right text-xl font-semibold whitespace-nowrap">
        <Profit value={profit} />
      </td>
    </tr>
  );
}

function ReturnMeasure({ deal, side }: { deal: Deal; side: Side }) {
  const result = deal.result[side];
  if (!result) return null;
  if (result.return === null) return <Measure label={`${SIDE_TEXT[side].name} return`} value="Not available" note={whyNoScore(deal, side)} />;
  return (
    <Measure
      label={side === "flip" ? "Return" : "Return each year"}
      value={formatPercent(result.return)}
      bad={result.return < 0}
      note={`${formatMoney(Math.abs(result.profit))} ${result.profit < 0 ? "loss" : "profit"} divided by ${formatMoney(result.cashIn)} cash in.`}
    />
  );
}

function Measure({ label, value, note, bad, children }: {
  label: string; value: string; note: React.ReactNode; bad?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className="py-2.5">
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
  return <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{children}</ul>;
}
