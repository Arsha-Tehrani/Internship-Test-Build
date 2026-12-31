import { Check } from "lucide-react";
import Link from "next/link";
import { Rate } from "@/components/app/badges";
import { Profit } from "@/components/app/profit";
import { SIDE_TEXT } from "@/components/app/side-text";
import { breakEven, whyNoScore, type Side } from "@/components/house/explain";
import { formatGap, formatMoney, formatPercent, formatScore, flagsFor, maxOffer, type RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { priceDifference, Recommendation } from "./recommendation";
import { LABEL_TEXT } from "@/components/app/score";
import { bestOf } from "./best";

interface Row {
  label: string;
  note?: string;
  cell(deal: RankedDeal): React.ReactNode;
  /** For rows where one value can be stronger than the others. */
  best?: { of(deal: RankedDeal): number | null; prefer: "high" | "low" };
}

const Small = ({ children }: { children: React.ReactNode }) => (
  <span className="mt-0.5 block text-xs font-normal text-muted-foreground sm:text-sm">{children}</span>
);

function rowsFor(side: Side): Row[] {
  const text = SIDE_TEXT[side];
  const money = (value: number | null | undefined) => (value == null ? "Needs data" : formatMoney(value));
  return [
    { label: "Asking price", cell: ({ listing }) => money(listing.listPrice), best: { of: (deal) => deal.listing.listPrice, prefer: "low" } },
    {
      label: "Assumed purchase price",
      cell: (deal) => <>{money(deal.resolved.inputs.price)}<Small>{priceDifference(deal)}</Small></>,
      best: { of: (deal) => deal.resolved.inputs.price, prefer: "low" },
    },
    {
      label: side === "flip" ? "Est. profit · flip project" : "Est. profit a year · rental",
      cell: (deal) => {
        const result = deal.result[side];
        return result ? <Profit value={result.profit} /> : <>Needs data<Small>{whyNoScore(deal, side)}</Small></>;
      },
      best: { of: (deal) => deal.result[side]?.profit ?? null, prefer: "high" },
    },
    {
      label: side === "flip" ? "Return on investment · flip project" : "Return a year · rental",
      cell: (deal) => {
        const result = deal.result[side];
        return <Rate value={result?.return ?? null} qualified={deal.dataIssues.length ? null : result?.qualified ?? false} />;
      },
      best: { of: (deal) => deal.result[side]?.return ?? null, prefer: "high" },
    },
    {
      label: "Against your minimum",
      cell: (deal) => {
        const result = deal.result[side];
        const minimum = deal.resolved.inputs[side === "flip" ? "flipTarget" : "rentalTarget"];
        if (!result || result.return === null || minimum === null) return "Needs data";
        return <span className="text-sm font-medium">{deal.dataIssues.length ? "Not confirmed" : result.qualified ? "Qualified" : "Below"}<Small>{formatGap(result.return, minimum, result.qualified).replace(/(?<!percentage )points/, "percentage points")}</Small></span>;
      },
    },
    { label: `Cash needed · ${text.name.toLowerCase()}`, cell: (deal) => money(deal.result[side]?.cashIn), best: { of: (deal) => deal.result[side]?.cashIn ?? null, prefer: "low" } },
    {
      label: "Maximum purchase price",
      note: `Most you can pay and still meet your ${text.name.toLowerCase()} minimum.`,
      cell: (deal) => {
        const offer = maxOffer(deal, side);
        if (!offer) return "Needs data";
        if (offer.most <= 0) return <>None<Small>No qualifying price</Small></>;
        return (
          <>
            {formatMoney(offer.most)}
            <Small>{offer.reduction === null ? "" : offer.reduction === 0 ? "Asking price is fine" : `${formatPercent(offer.reductionRate)} below asking`}</Small>
          </>
        );
      },
    },
    ...(side === "rental"
      ? [
          { label: "Monthly rent", cell: (deal: RankedDeal) => money(deal.resolved.inputs.monthlyRent), best: { of: (deal: RankedDeal) => deal.resolved.inputs.monthlyRent, prefer: "high" as const } },
          {
            label: "Years to break even",
            cell: (deal: RankedDeal) => {
              const { value, note } = breakEven(deal);
              return <>{value}{deal.result.rental?.breakEvenYears === null && <Small>{note}</Small>}</>;
            },
            best: { of: (deal: RankedDeal) => deal.result.rental?.breakEvenYears ?? null, prefer: "low" as const },
          },
        ]
      : []),
    { label: "Repairs", cell: (deal) => money(deal.resolved.inputs.repairs), best: { of: (deal) => deal.resolved.inputs.repairs, prefer: "low" } },
    { label: "Qualification", cell: (deal) => LABEL_TEXT[deal.result.label] },
    { label: "Strategy recommendation", cell: (deal) => <Recommendation deal={deal} /> },
    { label: "Days listed", cell: (deal) => deal.listing.daysListed },
    {
      label: `To verify · ${text.name.toLowerCase()}`,
      cell: (deal) => {
        const flags = [...deal.dataIssues.map(({ title }) => ({ id: title, title })), ...flagsFor(deal, side)];
        if (flags.length === 0) return <span className="font-normal">Nothing</span>;
        return (
          <ul className="space-y-1 text-xs font-medium text-check sm:text-sm">
            {flags.map((flag) => (
              <li key={flag.id}>{flag.title}</li>
            ))}
          </ul>
        );
      },
    },
    { label: `${text.name} score · stress-adjusted`, best: { of: (deal) => deal.result[side]?.score ?? null, prefer: "high" }, cell: (deal) => (deal.result[side]?.score == null ? "Needs data" : formatScore(deal.result[side].score)) },
    { label: "House score", best: { of: (deal) => deal.result.houseScore, prefer: "high" }, cell: (deal) => (deal.result.houseScore === null ? "Needs data" : formatScore(deal.result.houseScore)) },
  ];
}

/**
 * One table for every width, so nothing is in the page twice. On a phone each measure's name sits on
 * its own line with the values side by side under it, and the house names stay on screen.
 * The roles are spelled out because some browsers drop table meaning when `display` changes.
 */
export function CompareTable({ deals, side }: { deals: RankedDeal[]; side: Side }) {
  const houses = deals.map(({ listing }) => listing.id).join(",");
  const row = cn("grid md:table-row", deals.length === 2 ? "grid-cols-2" : "grid-cols-3");
  const cellClass = "min-w-0 px-2 [overflow-wrap:anywhere] md:px-3 lg:px-4";
  return (
    <div className="-mx-4 border-y bg-card sm:mx-0 sm:rounded-xl sm:border">
      <table role="table" aria-label={`Compare ${SIDE_TEXT[side].name.toLowerCase()}s`} className="block w-full md:table md:table-fixed md:border-separate md:border-spacing-0">
        <thead role="rowgroup" className="sticky top-(--header) z-[5] block border-b bg-card sm:rounded-t-xl md:table-header-group md:bg-transparent">
          <tr role="row" className={row}>
            <td role="cell" className="hidden rounded-tl-xl bg-card md:table-cell md:w-44 md:border-b md:px-4 md:text-sm md:font-semibold lg:w-56">{SIDE_TEXT[side].name} comparison</td>
            {deals.map(({ listing, rank, resolved }) => (
              <th key={listing.id} role="columnheader" scope="col" className={cn(cellClass, "pb-2 text-left align-top font-normal md:border-b md:bg-card md:py-2 md:last:rounded-tr-xl")}>
                <Link
                  href={`/house/${listing.id}?from=compare&houses=${houses}`}
                  className="flex min-h-11 items-center rounded text-sm leading-tight font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring md:text-base"
                >
                  {listing.address}
                </Link>
                <span className="block text-xs text-muted-foreground md:text-sm">{listing.city}, {listing.state}</span>
                <span className="block pt-1 text-xs font-medium">{rank == null ? "Unranked" : `Overall #${rank}`}{resolved.adjusted && <span className="block text-changed">Adjusted</span>}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block md:table-row-group">
          {rowsFor(side).map(({ label, note, cell, best }) => {
            const strongest = best ? bestOf(deals.map((deal) => (deal.dataIssues.length ? null : best.of(deal))), best.prefer) : [];
            return (
              <tr key={label} role="row" className={cn(row, "group border-b py-2.5 last:border-b-0 md:py-0")}>
                <th role="rowheader" scope="row" className="col-span-full px-3 pb-0.5 text-left text-xs font-medium text-muted-foreground md:border-b md:px-4 md:py-2.5 md:align-top md:text-sm md:group-last:border-b-0">
                  {label}{note && <Small>{note}</Small>}
                </th>
                {deals.map((deal, index) => (
                  <td key={deal.listing.id} role="cell" className={cn(cellClass, strongest[index] && "bg-good-soft", "text-sm font-semibold tabular-nums md:border-b md:py-3 md:align-top md:group-last:border-b-0 lg:text-base")}>
                    {cell(deal)}
                    {strongest[index] && (
                      <span className="mt-0.5 flex items-center gap-0.5 text-xs font-medium text-good">
                        <Check aria-hidden className="size-3" /> {best?.prefer === "low" ? "Lowest" : "Highest"}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
