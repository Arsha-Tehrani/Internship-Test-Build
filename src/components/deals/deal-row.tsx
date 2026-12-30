import { ArrowDown, ArrowUp } from "lucide-react";
import { AdjustedBadge, PendingBadge, Rate, VerifyBadge } from "@/components/app/badges";
import { Profit } from "@/components/app/profit";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { SIDE_TEXT } from "@/components/app/side-text";
import { flagsFor, formatMoney, type RankedDeal, type View } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { canSort, cityOf, nearMissIn, type Sort } from "./filter-deals";
import { HouseLink } from "./house-link";
import { NearMiss } from "./near-miss";

/** Two or three short lines on a phone, one table row on a wide screen. */
const COLUMNS = "lg:grid-cols-[2rem_minmax(11rem,1.4fr)_6rem_4rem_7rem_5.5rem_6rem_4rem_minmax(8rem,1fr)_2.75rem] lg:gap-x-3";

export function DealRow({ deal, strategy, onPreview }: { deal: RankedDeal; strategy: View["strategy"]; onPreview(id: string): void }) {
  const { listing, resolved, side, rank } = deal;
  const { price } = resolved.inputs;
  const result = side && deal.result[side];
  const flags = flagsFor(deal, strategy);
  const pending = listing.status === "Pending";
  const near = nearMissIn(deal, strategy);

  return (
    <article
      className={cn(
        "relative grid grid-cols-[1.25rem_minmax(0,1fr)_auto_2.75rem] items-center gap-x-2 py-2 pr-1.5 pl-3 hover:bg-muted/50 has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring has-[h3_a:focus-visible]:ring-inset lg:px-4",
        COLUMNS,
      )}
    >
      <p className="self-start text-sm leading-6 text-muted-foreground tabular-nums lg:self-center">
        {rank === null ? <><span aria-hidden>–</span><span className="sr-only">Not ranked</span></> : <><span className="sr-only">Rank </span>{rank}</>}
      </p>

      <div className="min-w-0 self-start lg:self-center">
        <h3 className="leading-6 font-medium">
          <HouseLink id={listing.id} onPreview={onPreview}>
            {listing.address}
          </HouseLink>
        </h3>
        <p className="text-sm text-muted-foreground">
          {cityOf(deal)}
          <span className="whitespace-nowrap tabular-nums lg:hidden"> · {price === null ? "No price" : formatMoney(price)}</span>
        </p>
      </div>

      <p className="hidden text-right tabular-nums lg:block">{price === null ? "No price" : formatMoney(price)}</p>
      <p className="hidden text-sm lg:block">{side && SIDE_TEXT[side].name}</p>

      {result && side ? (
        <div className="self-start text-right lg:contents">
          <p className="leading-6 font-semibold lg:font-medium">
            <span className="sr-only">{SIDE_TEXT[side].profit} </span>
            <Profit value={result.profit} />
            {SIDE_TEXT[side].per && <span className="text-xs font-normal text-muted-foreground">{SIDE_TEXT[side].per}</span>}
          </p>
          <p className="text-sm">
            <span className="text-muted-foreground lg:sr-only">{SIDE_TEXT[side].name} </span>
            <Rate value={result.return} qualified={result.qualified} className="font-medium" />
          </p>
        </div>
      ) : (
        <p className="self-start text-right text-sm leading-6 text-muted-foreground lg:col-span-2 lg:self-center">Needs data</p>
      )}

      <p className="hidden text-right tabular-nums lg:block">{result ? formatMoney(result.cashIn) : ""}</p>
      <p className="hidden text-right tabular-nums lg:block">{listing.daysListed}</p>

      <ShortlistButton listing={listing} iconOnly className="relative col-start-4 row-start-1 lg:col-start-10" />

      {(flags.length > 0 || pending || resolved.adjusted) && (
        <div className="col-span-3 col-start-2 flex flex-wrap items-center gap-x-3 lg:col-span-1 lg:col-start-9 lg:row-start-1">
          <VerifyBadge flags={flags} />
          {pending && <PendingBadge />}
          {resolved.adjusted && <AdjustedBadge />}
        </div>
      )}
      {near && (
        <p className="col-start-2 col-end-5 lg:col-end-10">
          <NearMiss offer={near} />
        </p>
      )}
    </article>
  );
}

const HEADINGS: { text: string; sort?: Sort | "rank"; right?: boolean; highFirst?: boolean }[] = [
  { text: "#", sort: "rank" },
  { text: "House" },
  { text: "Price", sort: "price", right: true },
  { text: "Option" },
  { text: "Profit", sort: "profit", right: true, highFirst: true },
  { text: "Return", sort: "return", right: true, highFirst: true },
  { text: "Cash needed", sort: "cash", right: true },
  { text: "Days", sort: "days", right: true, highFirst: true },
  { text: "Check first" },
];

/** Column names that sort. Wide screens only, since a phone row has no columns to name. */
export function RowHeadings({ strategy, sort, onSort }: { strategy: View["strategy"]; sort: Sort | null; onSort(sort: Sort | null): void }) {
  return (
    <div role="group" aria-label="Sort by" className={cn("hidden items-center border-b px-4 text-sm text-muted-foreground lg:grid", COLUMNS)}>
      {HEADINGS.map(({ text, sort: name, right, highFirst }) => {
        const key = name === "rank" ? null : name;
        const active = key !== undefined && key === sort;
        if (key === undefined || (key !== null && !canSort(key, strategy))) {
          return (
            <span key={text} className={cn(right && "text-right")}>
              {text}
            </span>
          );
        }
        const Arrow = highFirst ? ArrowDown : ArrowUp;
        return (
          <button
            key={text}
            type="button"
            aria-pressed={active}
            aria-label={key === null ? "Rank" : text}
            onClick={() => onSort(active ? null : key)}
            className={cn(
              "-mx-1 inline-flex min-h-11 items-center gap-0.5 rounded px-1 text-left whitespace-nowrap outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring",
              right && "justify-end text-right",
              active && "font-semibold text-primary",
            )}
          >
            {text}
            {active && key !== null && <Arrow aria-hidden className="size-3.5" />}
          </button>
        );
      })}
    </div>
  );
}
