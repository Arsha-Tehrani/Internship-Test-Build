import { formatMoney, formatPercent, type Deal } from "@/lib/deal";

export function PurchaseAdjustment({ deal }: { deal: Deal }) {
  const asking = deal.listing.listPrice;
  const price = deal.resolved.inputs.price;
  if (price === null || price === asking) return null;
  const change = asking === null ? null : price - asking;
  return (
    <span className="block text-sm text-changed tabular-nums">
      Assumed purchase price {formatMoney(price)}
      {change !== null && asking !== null && asking > 0 &&
        ` · ${formatMoney(Math.abs(change))} (${formatPercent(Math.abs(change) / asking)}) ${change > 0 ? "above" : "below"} asking`}
    </span>
  );
}
