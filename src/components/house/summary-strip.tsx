import { TargetBar } from "@/components/app/score";
import { formatScore, type Deal } from "@/lib/deal";
import { Profit } from "@/components/app/profit";

/** Stays under the site header, so she can see the results while she moves any slider. */
export function SummaryStrip({ deal }: { deal: Deal }) {
  const { flip, rental, houseScore } = deal.result;
  return (
    <section
      aria-label="Results at a glance"
      data-testid="summary"
      className="sticky top-14 z-[5] -mx-4 border-y bg-card px-4 py-2 md:mx-0 md:rounded-xl md:border"
    >
      <div className="grid grid-cols-[auto_1fr_1fr] gap-x-4 sm:gap-x-8">
        <div className="border-r pr-4 sm:pr-8">
          <div className="text-xs text-muted-foreground sm:text-sm">House</div>
          <div className="text-2xl leading-8 font-semibold tabular-nums">
            {houseScore === null ? <span className="text-sm">Needs data</span> : formatScore(houseScore)}
          </div>
        </div>
        <Side name="Flip" profit={flip?.profit ?? null} score={flip?.score ?? null} />
        <Side name="Rental" profit={rental?.profit ?? null} score={rental?.score ?? null} perYear />
      </div>
    </section>
  );
}

function Side({ name, profit, score, perYear }: { name: string; profit: number | null; score: number | null; perYear?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between text-xs text-muted-foreground sm:text-sm">
        <span>
          {name}
          {profit !== null && Math.round(profit) < 0 && " loss"}
        </span>
        {score !== null && (
          <span aria-hidden className="font-medium text-foreground tabular-nums">
            {formatScore(score)}
          </span>
        )}
      </div>
      <div className="truncate text-base leading-6 font-semibold">
        {profit === null ? (
          <span className="text-sm">Needs data</span>
        ) : (
          <>
            <Profit value={profit} short />
            {perYear && <span className="text-xs font-normal text-muted-foreground">/yr</span>}
          </>
        )}
      </div>
      {score !== null && <TargetBar name={name} score={score} className="my-1 h-1.5" />}
    </div>
  );
}
