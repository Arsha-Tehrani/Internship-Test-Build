import { Rate } from "@/components/app/badges";
import { Profit } from "@/components/app/profit";
import { Segmented } from "@/components/app/segmented";
import { SIDE_TEXT } from "@/components/app/side-text";
import { formatMoneyShort, SIDES, type Deal, type Side } from "@/lib/deal";

const OPTIONS = SIDES.map((side) => ({ value: side, text: SIDE_TEXT[side].name }));

/** Stays under the site header while she changes numbers, and only then. Shows one option at a time to stay one line tall. */
export function SummaryStrip({ deal, side, onSide }: { deal: Deal; side: Side; onSide(side: Side): void }) {
  const result = deal.result[side];
  return (
    <section
      aria-label="Results at a glance"
      className="flex items-center gap-2 border-t bg-card py-1.5 sm:gap-6"
    >
      <Segmented label="Show results for" value={side} options={OPTIONS} onChange={onSide} className="shrink-0 [&_label]:px-2" />
      {result ? (
        <dl className="grid flex-1 grid-cols-3 gap-1.5 text-right">
          <Figure label={side === "flip" ? "Profit" : "Net / yr"}>
            <Profit value={result.profit} short />
          </Figure>
          <Figure label={side === "flip" ? "ROI" : "ROI / yr"}>
            <Rate value={result.return} qualified={deal.dataIssues.length ? null : result.qualified} className="max-sm:[&_svg]:hidden" />
          </Figure>
          <Figure label="Cash">{formatMoneyShort(result.cashIn)}</Figure>
        </dl>
      ) : (
        <p className="flex-1 text-right font-medium">Needs data</p>
      )}
    </section>
  );
}

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs leading-4 text-muted-foreground">{label}</dt>
      <dd className="text-sm leading-5 font-semibold [overflow-wrap:anywhere] sm:text-base tabular-nums">{children}</dd>
    </div>
  );
}
