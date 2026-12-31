import { AdjustedBadge, GapNote } from "@/components/app/badges";
import { Profit } from "@/components/app/profit";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { SIDE_TEXT } from "@/components/app/side-text";
import { targetText } from "@/components/house/explain";
import { flagsFor, formatMoney, formatPercent, formatScore, recommend, type RankedDeal, type Side, type View } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { cityOf, nearMissIn } from "./filter-deals";
import { HouseLink } from "./house-link";
import { PurchaseAdjustment } from "./price";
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
      {name}: <Profit value={result.profit} />
      {side === "flip" ? " per project" : "/yr"} · {formatPercent(result.return)}
    </>
  );
}

/** One of the top three. The money comes first, and the score is a small detail. */
export function FeaturedCard({ deal, strategy, onPreview }: { deal: RankedDeal; strategy: View["strategy"]; onPreview(id: string): void }) {
  const { listing, resolved, rank } = deal;
  const { label, reason } = recommend(deal);
  const preference = label === "Rental" ? "rental" : label === "Flip" ? "flip" : null;
  const side = strategy === "both" ? preference ?? deal.side : strategy;
  const warnings = flagsFor(deal, strategy);
  const result = side && deal.result[side];
  if (!side || !result) return null;
  const text = SIDE_TEXT[side];
  const { flipTarget, rentalTarget } = resolved.inputs;
  const near = nearMissIn(deal, strategy);

  return (
    <article
      className={cn(
        "relative flex h-full flex-col rounded-xl border bg-card p-4 shadow-sm motion-safe:transition-shadow hover:shadow-md has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring",
        !deal.qualified && "border-dashed border-input",
      )}
    >
      <div className="flex items-start gap-2.5">
        <p className="mt-1 grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-sm font-semibold tabular-nums">
          <span className="sr-only">Rank </span>
          {rank}
        </p>
        <div className="min-w-0 flex-1 pt-1">
          <h3 className="leading-6 font-semibold wrap-anywhere">
            <HouseLink id={listing.id} onPreview={onPreview} className="after:rounded-xl">
              {listing.address}
            </HouseLink>
          </h3>
          <p className="text-sm text-muted-foreground">
            {cityOf(deal)} · <span className="font-medium text-foreground tabular-nums">Asking {formatMoney(listing.listPrice)}</span>
            <PurchaseAdjustment deal={deal} />
          </p>
        </div>
        <ShortlistButton listing={listing} iconOnly className="relative -mr-2 shrink-0" />
      </div>

      <div className="my-2 sm:my-3 flex flex-wrap items-center justify-between gap-1 border-y py-2 text-sm">
        <span className={cn("font-semibold", deal.qualified && "text-good")}>
          {strategy !== "both" && <span className="font-normal text-muted-foreground">Across both · </span>}
          {preference ? `${label} preferred` : label}
        </span>
        <span className="text-muted-foreground">
          {strategy === "both" ? "House" : text.name} score <strong data-testid="score" className="text-foreground tabular-nums">{formatScore(deal.score)}</strong>
        </span>
      </div>
      <span className="sr-only">{reason}</span>
      <dl className="grid grid-cols-[1.15fr_1fr_1.1fr] gap-1">
        <Figure label={side === "rental" ? "Rental profit/yr" : text.profit}>
          <Profit value={result.profit} />
        </Figure>
        <Figure label={side === "flip" ? "Project ROI" : "Annual return"}>{formatPercent(result.return)}</Figure>
        <Figure label="Cash needed">{formatMoney(result.cashIn)}</Figure>
      </dl>
      <div className="mt-2 mb-2 sm:mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <GapNote result={result} minimum={side === "flip" ? flipTarget : rentalTarget} minimumText={targetText(resolved.inputs, side)} />
        {resolved.adjusted && <AdjustedBadge />}
        {near && <NearMiss offer={near} />}
        {warnings.length > 0 && (
          <p className="text-sm font-medium text-check">Verify · {warnings[0].title}{warnings.length > 1 && ` (+${warnings.length - 1})`}</p>
        )}
      </div>
      <p className="mt-auto border-t pt-2 text-sm text-muted-foreground">
        {strategy === "both" ? <OtherOption deal={deal} side={other(side)} /> : `Showing ${strategy} estimates`}
      </p>
    </article>
  );
}

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-base leading-6 font-semibold tracking-tight wrap-anywhere xl:text-lg tabular-nums">{children}</dd>
    </div>
  );
}
