import { AdjustedBadge, GapNote, VerifyBadge } from "@/components/app/badges";
import { Profit } from "@/components/app/profit";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { SIDE_TEXT } from "@/components/app/side-text";
import { targetText } from "@/components/house/explain";
import { flagsFor, formatMoney, formatPercent, formatScore, type RankedDeal, type Side, type View } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { cityOf, nearMissIn } from "./filter-deals";
import { HouseLink } from "./house-link";
import { NearMiss } from "./near-miss";

const other = (side: Side): Side => (side === "flip" ? "rental" : "flip");

/** One line about the option the card doesn't show, so nothing about the house is hidden. */
function OtherOption({ deal, side }: { deal: RankedDeal; side: Side }) {
  const name = SIDE_TEXT[side].name;
  const result = deal.result[side];
  if (deal.overCash.includes(side)) return <>{name} needs more cash than you have</>;
  if (!result || result.return === null) return <>{name}: needs data</>;
  return (
    <>
      {name}: <Profit value={result.profit} short />
      {SIDE_TEXT[side].per}, {formatPercent(result.return)}
    </>
  );
}

/** One of the top three. The money comes first, and the score is a small detail. */
export function FeaturedCard({ deal, strategy, onPreview }: { deal: RankedDeal; strategy: View["strategy"]; onPreview(id: string): void }) {
  const { listing, resolved, side, rank } = deal;
  const result = side && deal.result[side];
  if (!side || !result) return null;
  const text = SIDE_TEXT[side];
  const { price, flipTarget, rentalTarget } = resolved.inputs;
  const near = nearMissIn(deal, strategy);

  return (
    <article
      className={cn(
        "relative h-full rounded-xl border bg-card px-3.5 pt-2 pb-2.5 transition-shadow hover:shadow-md has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring",
        !deal.qualified && "border-dashed border-input",
      )}
    >
      <div className="flex items-start gap-2.5">
        <p className="pt-1 text-lg leading-6 font-semibold text-muted-foreground tabular-nums">
          <span className="sr-only">Rank </span>
          {rank}
        </p>
        <div className="min-w-0 flex-1 pt-1">
          <h3 className="leading-6 font-semibold">
            <HouseLink id={listing.id} onPreview={onPreview} className="after:rounded-xl">
              {listing.address}
            </HouseLink>
          </h3>
          <p className="text-sm text-muted-foreground">
            {cityOf(deal)} · <span className="font-medium text-foreground tabular-nums">{formatMoney(price)}</span>
          </p>
        </div>
        <ShortlistButton listing={listing} iconOnly className="relative -mr-2 shrink-0" />
      </div>

      <dl className="mt-1.5 grid grid-cols-[1.25fr_1fr_1.1fr] gap-2">
        <Figure label={text.profit}>
          <Profit value={result.profit} />
          {text.per && <span className="text-sm font-medium text-muted-foreground">{text.per}</span>}
        </Figure>
        <Figure label={text.rate}>{formatPercent(result.return)}</Figure>
        <Figure label="Cash needed">{formatMoney(result.cashIn)}</Figure>
      </dl>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
        <GapNote result={result} minimum={side === "flip" ? flipTarget : rentalTarget} minimumText={targetText(resolved.inputs, side)} />
        <VerifyBadge flags={flagsFor(deal, strategy)} />
        {resolved.adjusted && <AdjustedBadge />}
        {near && <NearMiss offer={near} />}
      </div>

      <p className="mt-1 flex items-baseline justify-between gap-3 border-t pt-1.5 text-sm text-muted-foreground">
        <span>
          {strategy === "both" ? (
            <>
              {deal.stronger && <span className="block font-medium text-foreground">{text.name} is the stronger option</span>}
              <OtherOption deal={deal} side={other(side)} />
            </>
          ) : (
            `${text.name} only`
          )}
        </span>
        <span className="whitespace-nowrap">
          Score <span data-testid="score" className="font-medium text-foreground tabular-nums">{formatScore(deal.score)}</span>
        </span>
      </p>
    </article>
  );
}

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-[1.1875rem] leading-6 font-semibold tracking-tight whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}
