import { SIDE_TEXT } from "@/components/app/side-text";
import { formatMoney, formatPercent, maxOffer, SIDES, type Deal } from "@/lib/deal";
import { offerNote } from "./explain";

/** The highest price that still reaches her minimum, next to what the seller asks. */
export function OfferSection({ deal }: { deal: Deal }) {
  const asking = deal.listing.listPrice;
  return (
    <section aria-labelledby="offer-title" className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="offer-title" className="font-semibold">
          Maximum purchase price
        </h2>
        <p className="text-sm text-muted-foreground">
          Asking price <span className="font-medium text-foreground tabular-nums">{asking === null ? "missing" : formatMoney(asking)}</span>
        </p>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Highest whole-dollar price that meets your return minimum before applying a cash limit.
        Buying costs and property tax change with the purchase price.
      </p>
      <dl className="mt-1 grid gap-x-10 divide-y md:grid-cols-2 md:divide-y-0">
        {SIDES.map((side) => {
          const offer = maxOffer(deal, side);
          return (
            <div key={side} className="py-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt>As a {SIDE_TEXT[side].name.toLowerCase()}</dt>
                <dd className="text-lg font-semibold tabular-nums">{!offer ? "Needs data" : offer.most > 0 ? formatMoney(offer.most) : "No feasible price"}</dd>
              </div>
              {offer && offer.reduction !== null && offer.reduction > 0 && (
                <dd className="text-right text-sm font-medium tabular-nums">
                  {formatMoney(offer.reduction)} ({formatPercent(offer.reductionRate)}) below asking
                </dd>
              )}
              <dd className="text-sm text-muted-foreground">{offerNote(deal, side)}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
