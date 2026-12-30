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
      className="sticky top-(--header) z-[5] -mx-4 flex items-center gap-2.5 border-b bg-card px-4 py-1 sm:gap-6 md:mx-0 md:rounded-t-xl"
    >
      <Segmented label="Show results for" value={side} options={OPTIONS} onChange={onSide} className="shrink-0 [&_label]:px-3.5" />
      {result ? (
        <dl className="grid flex-1 grid-cols-[1.2fr_1fr_1fr] gap-1.5 text-right">
          <Figure label="Profit">
            <Profit value={result.profit} short />
            {SIDE_TEXT[side].per && <span className="text-xs font-normal text-muted-foreground">{SIDE_TEXT[side].per}</span>}
          </Figure>
          <Figure label="Return">
            <Rate value={result.return} qualified={result.qualified} />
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
      <dd className="text-[0.9375rem] leading-5 font-semibold whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}
