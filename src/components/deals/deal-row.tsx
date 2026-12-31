import { ArrowDown, ArrowUp } from "lucide-react";
import { AdjustedBadge, LabelBadge, PendingBadge, Rate, VerifyBadge } from "@/components/app/badges";
import { PendingLine } from "@/components/house/flag-list";
import { Profit } from "@/components/app/profit";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { SIDE_TEXT } from "@/components/app/side-text";
import { flagsFor, formatMoney, type RankedDeal, type View } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { canSort, cityOf, nearMissIn, type Sort } from "./filter-deals";
import { HouseLink } from "./house-link";
import { PurchaseAdjustment } from "./price";
import { NearMiss } from "./near-miss";

/** Two or three short lines on a phone, one table row on a wide screen. */
const COLUMNS = "xl:grid-cols-[2rem_minmax(11rem,1.4fr)_6rem_4rem_7rem_5.5rem_7rem_4rem_minmax(7rem,1fr)_2.75rem] xl:gap-x-3";

export function DealRow({ deal, strategy, onPreview }: { deal: RankedDeal; strategy: View["strategy"]; onPreview(id: string): void }) {
  const { listing, resolved, side, rank } = deal;
  const { price } = resolved.inputs;
  const { dataIssues } = deal;
  // Figures built on bad data would look like an answer here. The house page shows what can be worked out.
  const result = side && !dataIssues.length && deal.result[side];
  const flags = flagsFor(deal, strategy);
  const pending = listing.status === "Pending";
  const near = nearMissIn(deal, strategy);

  return (
    <article
      className={cn(
        "relative grid grid-cols-[1.25rem_minmax(0,1fr)_auto_2.75rem] items-center gap-x-2 py-2 pr-1.5 pl-3 hover:bg-muted/50 has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring has-[h3_a:focus-visible]:ring-inset xl:px-4",
        COLUMNS,
      )}
    >
      <p className="self-start text-sm leading-6 text-muted-foreground tabular-nums xl:self-center">
        {rank === null ? <><span aria-hidden>–</span><span className="sr-only">Not ranked</span></> : <><span className="sr-only">Rank </span>{rank}</>}
      </p>

      <div className="min-w-0 self-start xl:self-center">
        <h3 className="leading-6 font-medium wrap-anywhere">
          <HouseLink id={listing.id} onPreview={onPreview}>
            {listing.address}
          </HouseLink>
        </h3>
        <p className="text-sm text-muted-foreground">
          {cityOf(deal)}
          <span className="block tabular-nums">Asking {formatMoney(listing.listPrice)}</span>
          <PurchaseAdjustment deal={deal} />
        </p>
      </div>

      <p className="hidden text-right tabular-nums wrap-anywhere xl:block">{price === null ? "No price" : formatMoney(price)}</p>
      <p className="hidden text-sm xl:block">{result && side && SIDE_TEXT[side].name}</p>

      {result && side ? (
        <div className="max-w-36 self-start text-right wrap-anywhere xl:contents">
          <p className="leading-6 font-semibold xl:font-medium">
            <span className="sr-only">{SIDE_TEXT[side].profit} </span>
            <Profit value={result.profit} />
            {SIDE_TEXT[side].per && <span className="text-xs font-normal text-muted-foreground">{SIDE_TEXT[side].per}</span>}
          </p>
          <p className="text-sm">
            <span className="text-muted-foreground xl:sr-only">{SIDE_TEXT[side].name} </span>
            <Rate value={result.return} qualified={result.qualified} className="font-medium" />
          </p>
          <p className="text-xs text-muted-foreground tabular-nums xl:hidden">Cash {formatMoney(result.cashIn)}</p>
        </div>
      ) : (
        <p className="self-start text-right leading-6 xl:col-span-2 xl:self-center"><LabelBadge label="needs-data" /></p>
      )}

      <p className="hidden text-right tabular-nums wrap-anywhere xl:block">{result ? formatMoney(result.cashIn) : ""}</p>
      <p className="hidden text-right tabular-nums xl:block">{listing.daysListed}</p>

      <ShortlistButton listing={listing} iconOnly className="relative col-start-4 row-start-1 xl:col-start-10" />

      {(flags.length > 0 || pending || resolved.adjusted) && (
        <div className="col-span-3 col-start-2 flex flex-wrap items-center gap-x-3 xl:col-span-1 xl:col-start-9 xl:row-start-1">
          {!dataIssues.length && <VerifyBadge flags={flags} />}
          {pending && <PendingBadge />}
          {resolved.adjusted && <AdjustedBadge />}
        </div>
      )}
      {dataIssues.length > 0 && (
        <p className="col-start-2 col-end-5 text-sm font-medium text-check xl:col-end-10">{dataIssues.map(({ title }) => title).join(" · ")}</p>
      )}
      {pending && <p className="col-start-2 col-end-5 xl:col-end-10"><PendingLine /></p>}
      {near && (
        <p className="col-start-2 col-end-5 xl:col-end-10">
          <NearMiss offer={near} />
        </p>
      )}
    </article>
  );
}

const HEADINGS: { text: string; sort?: Sort | "rank"; right?: boolean; highFirst?: boolean }[] = [
  { text: "#", sort: "rank" },
  { text: "House" },
  { text: "Assumed", sort: "price", right: true },
  { text: "Figures" },
  { text: "Profit", sort: "profit", right: true, highFirst: true },
  { text: "Return", sort: "return", right: true, highFirst: true },
  { text: "Cash needed", sort: "cash", right: true },
  { text: "Days", sort: "days", right: true, highFirst: true },
  { text: "Check first" },
];

/** Column names that sort. Compact layouts use the same choices in a select. */
export function RowHeadings({ strategy, sort, onSort }: { strategy: View["strategy"]; sort: Sort | null; onSort(sort: Sort | null): void }) {
  return (
    <>
      <label className="flex items-center gap-2 border-b px-4 text-sm text-muted-foreground xl:hidden">
        Sort by
        <select
          className="min-h-11 min-w-0 flex-1 truncate bg-card font-medium text-foreground"
          value={sort ?? "rank"}
          onChange={(event) => onSort(event.target.value === "rank" ? null : event.target.value as Sort)}
        >
          <option value="rank">Ranking order</option>
          {HEADINGS.map(({ sort: key, text, highFirst }) => key && key !== "rank" && canSort(key, strategy) && (
            <option key={key} value={key}>
              {key === "price" ? "Assumed purchase price" : text} · {highFirst ? "highest first" : "lowest first"}
            </option>
          ))}
        </select>
      </label>
      <div role="group" aria-label="Sort by" className={cn("hidden items-center border-b px-4 text-sm text-muted-foreground xl:grid", COLUMNS)}>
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
              aria-label={key === null ? "Rank" : key === "price" ? "Assumed purchase price" : text}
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
    </>
  );
}
