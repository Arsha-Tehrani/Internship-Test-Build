import { Disclosure, DisclosureGroup } from "@/components/app/disclosure";
import { SourceList } from "@/components/app/source-links";
import { formatMoney, formatPercent, type HouseKey, type RankedDeal } from "@/lib/deal";
import { geographyFor } from "@/lib/deal/geography";
import { equityYield, preferenceText, recommend } from "@/lib/deal/recommend";
import { FlipBreakdown, MarketScores, RentalBreakdown, ScoreExplained } from "./breakdowns";
import { OfferSection } from "./offer-section";
import { StressSection } from "./stress-section";

type Props = { deal: RankedDeal; onEdit?: (key: HouseKey) => void };

function points(rate: number | null) {
  return rate === null || !Number.isFinite(rate) ? "–" : `${Number((rate * 100).toFixed(2))} pp`.replace("-", "−");
}

function Strategy({ deal }: Props) {
  const rec = recommend(deal);
  const { flip, rental } = deal.result;
  const { appreciation, tolerance } = deal.resolved.inputs;
  const rows = [
    ["Resale value (ARV)", formatMoney(deal.resolved.inputs.resaleValue)],
    ["Less selling costs", formatMoney(flip?.sellingCosts)],
    ["Net sale proceeds", formatMoney(rec.realizableEquity)],
    ["Annual rental profit", formatMoney(rental?.profit)],
    ["Profit ÷ net proceeds", formatPercent(equityYield(rental?.profit, rec.realizableEquity), 2)],
    ["Plus annual appreciation", formatPercent(appreciation, 2)],
    ["Annual hold return", formatPercent(rec.holdReturn, 2)],
    ["Alternative annual return", formatPercent(rec.alternativeReturn, 2)],
    ["Hold minus alternative", points(rec.difference)],
    ["Decision tolerance", points(tolerance)],
    ["Recommendation", preferenceText(rec.label)],
  ];
  return (
    <Disclosure title="Strategy recommendation" summary={preferenceText(rec.label)}>
      <p className="mb-3 font-medium">{rec.reason}</p>
      <dl className="divide-y text-sm">
        {rows.map(([name, value]) => (
          <div key={name} className="flex flex-wrap justify-between gap-x-3 py-2">
            <dt>{name}</dt><dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-prose text-sm text-muted-foreground">
        When both qualify, compare keeping the property with selling and reinvesting the proceeds.
        A gap within your tolerance in percentage points (pp) makes both competitive.
        This simplified projection depends on your assumptions. Appreciation affects only this comparison.
      </p>
    </Disclosure>
  );
}

function Sources({ deal }: Props) {
  return (
    <Disclosure title="Methodology and sources" summary="Costs and benchmarks">
      <p className="mb-3 text-sm text-muted-foreground">
        Estimates assume cash purchases before income tax. Calculations use unrounded amounts.
        The flip includes holding costs for the renovation and sale period. Rental expenses cover a full year.
      </p>
      <dl className="grid gap-x-12 md:grid-cols-2">
        {(["taxRate", "insurance"] as const).map((key) => {
          const geo = geographyFor(deal.listing, key);
          const { value, source } = deal.resolved.details[key];
          const amount = key === "taxRate" ? formatPercent(value, 2) : formatMoney(value);
          const origin = source === "house" ? "Your adjustment" : source === "settings" ? "Your settings" : geo?.area;
          return (
            <div key={key} className="border-t py-3 text-sm">
              <dt className="font-medium">{key === "taxRate" ? "Annual property tax" : "Annual insurance"} · {amount} · {origin ?? "Needs data"}</dt>
              <dd className="text-muted-foreground">
                {geo ? <>
                  <p>{geo.basis}</p>
                  <a className="inline-flex min-h-11 items-center text-primary underline underline-offset-4" href={geo.url} target="_blank" rel="noreferrer">
                    {geo.area} reference · {geo.source}, {geo.year}
                  </a>
                </> : "No local estimate available."}
              </dd>
            </div>
          );
        })}
      </dl>
      <SourceList keys={["buyingRate", "sellingRate", "holdingMonths", "monthlyUtilities", "vacancyRate", "managementRate", "maintenanceRate", "flipTypical", "rentalTypical"]} />
    </Disclosure>
  );
}

export function Analysis({ deal, onEdit }: Props) {
  const { flip, rental } = deal.result;
  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <DisclosureGroup>
        <Disclosure title="Flip calculation" summary={flip ? `${formatMoney(flip.profit)} project profit` : "Needs data"}>
          <FlipBreakdown deal={deal} onEdit={onEdit} />
        </Disclosure>
        <Disclosure title="Rental calculation" summary={rental ? `${formatMoney(rental.profit)} annual profit` : "Needs data"}>
          <RentalBreakdown deal={deal} onEdit={onEdit} />
        </Disclosure>
        <Disclosure title="Stress testing" summary="Combined downside">
          <StressSection deal={deal} />
        </Disclosure>
      </DisclosureGroup>
      <OfferSection deal={deal} />
      <DisclosureGroup>
        <Strategy deal={deal} />
        <Disclosure title="Property score breakdown" summary={deal.score == null ? "Unranked" : `${deal.score.toFixed(1)} / 100`}>
          <ScoreExplained deal={deal} />
        </Disclosure>
        <Disclosure title="Market comparison" summary="Reference only">
          <MarketScores deal={deal} />
        </Disclosure>
        <Sources deal={deal} />
      </DisclosureGroup>
    </div>
  );
}
