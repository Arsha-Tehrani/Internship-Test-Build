import { SIDE_TEXT } from "@/components/app/side-text";
import { formatMoney, formatPercent, type nearMiss } from "@/lib/deal";

/** "Qualifies as a flip at $172,091, 2.2% below asking" */
export function NearMiss({ offer }: { offer: NonNullable<ReturnType<typeof nearMiss>> }) {
  return (
    <span className="text-sm text-muted-foreground">
      Qualifies as a {SIDE_TEXT[offer.side].name.toLowerCase()} at <span className="font-medium text-foreground tabular-nums">{formatMoney(offer.most)}</span>,{" "}
      {formatPercent(offer.reductionRate)} below asking
    </span>
  );
}
