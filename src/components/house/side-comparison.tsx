import { Profit } from "@/components/app/profit";
import { formatGap, formatMoney, formatPercent, preferenceText, recommend, SIDES, type Deal, type RankedDeal, type Side } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { targetText, whyNoScore } from "./explain";

type ComparisonDeal = Deal & Partial<Pick<RankedDeal, "overCash">>;

function strategyStatus(deal: ComparisonDeal, side: Side) {
  if (deal.overCash?.includes(side)) return "Over cash limit";
  const outcome = deal.result[side];
  if (outcome?.return == null) return "Needs data";
  if (deal.dataIssues.length > 0) return "Not confirmed";
  return outcome.qualified ? "Qualified" : "Below minimum";
}

export function SideComparison({ deal, className }: { deal: ComparisonDeal; className?: string }) {
  const { result, resolved: { inputs } } = deal;
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 sm:gap-6", className)}>
      {SIDES.map((side) => {
        const flip = side === "flip";
        const outcome = result[side];
        const overCash = deal.overCash?.includes(side);
        const minimum = flip ? inputs.flipTarget : inputs.rentalTarget;
        return (
          <section key={side} className="min-w-0 border-t pt-3 tabular-nums [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h3 className="font-semibold">{flip ? "Flip" : "Rental"}</h3>
              {outcome?.return != null && <span className={cn("text-sm font-medium", outcome.qualified && !overCash && !deal.dataIssues.length ? "text-good" : "text-muted-foreground")}>
                {strategyStatus(deal, side)}
              </span>}
            </div>
            {outcome && (
              <>
                <p className="mt-1 text-2xl font-semibold tracking-tight">
                  <Profit value={flip ? outcome.profit : outcome.profit / 12} />
                  <span className="ml-1.5 text-sm font-normal tracking-normal text-muted-foreground">{flip ? "net profit" : "net / month"}</span>
                </p>
                <dl className="mt-2 space-y-1.5 text-sm">
                  <Row label={flip ? "Project ROI" : "Annual cash-on-cash"} value={formatPercent(outcome.return)} />
                  <Row label={flip ? "Holding time" : "Annual net profit"} value={flip
                    ? inputs.holdingMonths + (inputs.holdingMonths === 1 ? " month" : " months")
                    : formatMoney(outcome.profit)} />
                  <Row label="Cash needed" value={formatMoney(outcome.cashIn)} />
                </dl>
                {outcome.return !== null && minimum !== null && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {formatGap(outcome.return, minimum, outcome.qualified)} the {targetText(inputs, side)} minimum
                  </p>
                )}
              </>
            )}
            {outcome?.return == null && <p className="mt-2 text-sm text-check">Needs data. {whyNoScore(deal, side)}</p>}
          </section>
        );
      })}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex flex-wrap items-baseline justify-between gap-x-2">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="font-semibold">{value}</dd>
  </div>;
}

/** Keep both cash requirements visible as edits change which strategies fit. */
export function CashSummary({ deal, maxCash }: { deal: RankedDeal; maxCash: number }) {
  return (
    <section aria-label="Results at a glance" className="border-t py-2 text-sm tabular-nums">
      <p className="font-medium">Cash limit {formatMoney(maxCash)} · {preferenceText(recommend(deal).label)}</p>
      {SIDES.map((side) => {
        const outcome = deal.result[side];
        return (
          <div key={side} className="flex flex-wrap justify-between gap-x-2">
            <span>{side === "flip" ? "Flip" : "Rental"} · {formatMoney(outcome?.cashIn)} required</span>
            <span>{formatMoney(outcome?.profit)} {side === "flip" ? "profit" : "net / yr"}</span>
            <span>{formatPercent(outcome?.return)} · {strategyStatus(deal, side)}</span>
          </div>
        );
      })}
    </section>
  );
}
