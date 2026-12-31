import { ChevronDown } from "lucide-react";
import { formatMoney, formatPercent, recommend, type RankedDeal } from "@/lib/deal";

export function priceDifference({ listing, resolved }: RankedDeal) {
  const asking = listing.listPrice;
  const price = resolved.inputs.price;
  if (asking == null || price == null || asking === price) return null;
  const delta = Math.abs(price - asking);
  const percent = asking > 0 ? ` (${formatPercent(delta / asking)})` : "";
  return `${formatMoney(delta)}${percent} ${price < asking ? "below" : "above"} asking`;
}

export function Recommendation({ deal }: { deal: RankedDeal }) {
  const { flip, rental } = deal.result;
  const { label, reason, realizableEquity, holdReturn, alternativeReturn, difference } = recommend(deal);
  const title = label === "Rental" || label === "Flip" ? `${label} preferred` : label;
  const figures = [
    ["After-repair value (ARV)", formatMoney(deal.resolved.inputs.resaleValue)],
    ["Estimated selling costs", formatMoney(flip?.sellingCosts)],
    ["Net sale proceeds", formatMoney(realizableEquity)],
    ["Annual rental profit", formatMoney(rental?.profit)],
    ["Profit ÷ net proceeds", formatPercent(rental && realizableEquity ? rental.profit / realizableEquity : null)],
    ["Expected annual appreciation", formatPercent(deal.resolved.inputs.appreciation)],
    ["Annual hold return", formatPercent(holdReturn)],
    ["Alternative annual return", formatPercent(alternativeReturn)],
    ["Hold minus alternative", difference == null ? "Unavailable" : formatPercent(difference).replace("%", " percentage points")],
    ["Recommendation", title],
  ];
  return (
    <div className="text-left text-xs font-normal sm:text-sm">
      <p className="font-semibold text-foreground">{title}</p>
      <p className="mt-1 leading-relaxed text-muted-foreground">{reason}</p>
      <details className="group/calc">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          Calculation<span className="sr-only"> for {deal.listing.address}</span>
          <ChevronDown aria-hidden className="size-3.5 shrink-0 group-open/calc:rotate-180 motion-safe:transition-transform motion-safe:duration-200" />
        </summary>
        <dl className="divide-y border-y tabular-nums">
          {figures.map(([name, value]) => (
            <div key={name} className="flex flex-wrap justify-between gap-x-2 py-1.5">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-muted-foreground">This simplified projection uses your assumptions. Actual returns may vary.</p>
      </details>
    </div>
  );
}
