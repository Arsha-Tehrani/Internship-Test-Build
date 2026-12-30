import { formatMoney, formatMoneyShort } from "@/lib/deal";
import { cn } from "@/lib/utils";

/** A loss has a minus sign, a color and, for screen readers, the word. */
export function Profit({ value, short = false, className }: { value: number; short?: boolean; className?: string }) {
  const loss = Math.round(value) < 0;
  return (
    <span className={cn("tabular-nums", loss && "text-destructive", className)}>
      {loss && <span className="sr-only">Loss of </span>}
      {short ? formatMoneyShort(value) : formatMoney(value)}
    </span>
  );
}
