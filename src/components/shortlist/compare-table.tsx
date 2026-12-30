import Link from "next/link";
import { LABEL_TEXT, TargetBar } from "@/components/app/score";
import { breakEven, whyNoScore, type Side } from "@/components/house/explain";
import { Profit } from "@/components/house/profit";
import { formatMoney, formatPercent, formatScore, type RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";

interface Row {
  label: string;
  /** Said before the label by screen readers, since the group title is far away. */
  group?: string;
  cell(deal: RankedDeal): React.ReactNode;
}

const NeedsData = ({ deal, side }: { deal: RankedDeal; side: Side }) => (
  <>
    Needs data
    <Small>{whyNoScore(deal, side)}</Small>
  </>
);

const Small = ({ children }: { children: React.ReactNode }) => (
  <span className="mt-0.5 block text-xs font-normal text-muted-foreground sm:text-sm">{children}</span>
);

function sideRows(side: Side): Row[] {
  const name = side === "flip" ? "Flip" : "Rental";
  return [
    {
      label: side === "flip" ? "Profit" : "Profit a year",
      group: name,
      cell: (deal) => {
        const result = deal.result[side];
        return result ? <Profit value={result.profit} /> : <NeedsData deal={deal} side={side} />;
      },
    },
    {
      label: side === "flip" ? "Return, whole project" : "Return a year",
      group: name,
      cell: (deal) => {
        const rate = deal.result[side]?.return ?? null;
        return rate === null ? "Needs data" : <span className={cn(rate < 0 && "text-destructive")}>{formatPercent(rate)}</span>;
      },
    },
    {
      label: "Score",
      group: name,
      cell: (deal) => {
        const score = deal.result[side]?.score ?? null;
        if (score === null) return "Needs data";
        return (
          <>
            <span aria-hidden>{formatScore(score)}</span>
            <TargetBar name={name} score={score} className="mt-2 mb-1 h-1.5 max-w-40" />
          </>
        );
      },
    },
    {
      label: "Cash needed",
      group: name,
      cell: (deal) => {
        const result = deal.result[side];
        return result ? formatMoney(result.cashIn) : "Needs data";
      },
    },
  ];
}

const GROUPS: { title: string; rows: Row[] }[] = [
  { title: "Flip", rows: sideRows("flip") },
  {
    title: "Rental",
    rows: [
      ...sideRows("rental"),
      {
        label: "Years to break even",
        cell: (deal) => {
          const { value, note } = breakEven(deal);
          return (
            <>
              {value}
              {deal.result.rental?.breakEvenYears === null && <Small>{note}</Small>}
            </>
          );
        },
      },
    ],
  },
  {
    title: "The house",
    rows: [
      { label: "Repairs", cell: (deal) => (deal.resolved.inputs.repairs === null ? "Needs data" : formatMoney(deal.resolved.inputs.repairs)) },
      { label: "Days listed", cell: (deal) => deal.listing.daysListed },
      {
        label: "Flags to verify",
        cell: (deal) =>
          deal.flags.length === 0 ? (
            <span className="font-normal">None</span>
          ) : (
            <ul className="space-y-1 text-sm font-medium text-check">
              {deal.flags.map((flag) => (
                <li key={flag.id}>{flag.title}</li>
              ))}
            </ul>
          ),
      },
    ],
  },
];

/**
 * One table for every width, so nothing is in the page twice. On a phone each measure's name sits on
 * its own line with the values side by side under it, and the house names stay on screen.
 * The roles are spelled out because some browsers drop table meaning when `display` changes.
 */
export function CompareTable({ deals }: { deals: RankedDeal[] }) {
  const row = cn("grid md:table-row", deals.length === 2 ? "grid-cols-2" : "grid-cols-3");
  const cell = "min-w-0 px-2 md:px-4";
  return (
    <div className="rounded-xl border bg-card">
      <table role="table" aria-labelledby="compare-title" className="block w-full md:table md:table-fixed md:border-separate md:border-spacing-0">
        <thead role="rowgroup" className="sticky top-14 z-[5] block rounded-t-xl border-b bg-card md:table-header-group md:bg-transparent">
          <tr role="row" className={row}>
            <td role="cell" className="hidden rounded-tl-xl bg-card md:table-cell md:w-52 md:border-b" />
            {deals.map(({ listing }) => (
              <th key={listing.id} role="columnheader" scope="col" className={cn(cell, "py-1 text-left align-top font-normal md:border-b md:bg-card md:py-2 md:last:rounded-tr-xl")}>
                <Link
                  href={`/house/${listing.id}`}
                  className="flex min-h-11 items-center rounded text-sm leading-tight font-semibold text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring md:text-base"
                >
                  {listing.address}
                </Link>
                <span className="block text-xs text-muted-foreground md:text-sm">{listing.city}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block md:table-row-group">
          <CompareRow
            className={row}
            cellClass={cell}
            deals={deals}
            label="House score"
            cell={(deal) => (
              <>
                <span className="text-4xl leading-none tracking-tight md:text-5xl">
                  {deal.result.houseScore === null ? <span className="text-base tracking-normal">Needs data</span> : formatScore(deal.result.houseScore)}
                </span>
                <Small>{LABEL_TEXT[deal.result.label]}</Small>
              </>
            )}
          />
        </tbody>
        {GROUPS.map((group) => (
          <tbody key={group.title} role="rowgroup" className="block border-t-2 md:table-row-group">
            <tr role="row" className="block md:table-row">
              <th role="rowheader" scope="rowgroup" colSpan={deals.length + 1} className="block px-2 pt-4 text-left font-semibold md:table-cell md:border-t-2 md:px-4">
                {group.title}
              </th>
            </tr>
            {group.rows.map((r) => (
              <CompareRow key={r.label} className={row} cellClass={cell} deals={deals} {...r} />
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function CompareRow({ label, group, cell, deals, className, cellClass }: Row & { deals: RankedDeal[]; className: string; cellClass: string }) {
  return (
    <tr role="row" className={cn(className, "group border-b py-2 last:border-b-0 md:py-0")}>
      <th
        role="rowheader"
        scope="row"
        className="col-span-full px-2 pb-0.5 text-left text-sm font-normal text-muted-foreground md:border-b md:px-4 md:py-3 md:align-top md:text-base md:group-last:border-b-0"
      >
        {group && <span className="sr-only">{group}: </span>}
        {label}
      </th>
      {deals.map((deal) => (
        <td key={deal.listing.id} role="cell" className={cn(cellClass, "font-semibold tabular-nums md:border-b md:py-3 md:align-top md:group-last:border-b-0")}>
          {cell(deal)}
        </td>
      ))}
    </tr>
  );
}
