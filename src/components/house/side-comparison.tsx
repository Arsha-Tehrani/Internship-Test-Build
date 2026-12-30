import { Check, Minus } from "lucide-react";
import { Profit } from "@/components/app/profit";
import { SIDE_TEXT } from "@/components/app/side-text";
import { formatMoney, formatPercent, SIDES, type Deal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { targetText, whyNoScore, type Side } from "./explain";

/** Flip next to rental: the same five facts for each, and which one scores higher. It never says which to do. */
export function SideComparison({ deal, className }: { deal: Deal; className?: string }) {
  const { result, resolved } = deal;
  const row = (label: string, cell: (side: Side) => React.ReactNode, strong = false) => (
    <tr className="border-t">
      <th scope="row" className="py-1.5 pr-2 text-left text-sm font-normal text-muted-foreground">
        {label}
      </th>
      {SIDES.map((side) => (
        <td key={side} className={cn("py-1.5 pl-2 text-right tabular-nums", strong ? "text-lg leading-6 font-semibold" : "font-medium")}>
          {result[side] ? cell(side) : <span className="text-sm font-normal text-muted-foreground">Needs data</span>}
        </td>
      ))}
    </tr>
  );
  const missing = SIDES.filter((side) => (result[side]?.return ?? null) === null);

  return (
    <div className={className}>
      <table className="w-full table-fixed">
        <caption className="sr-only">Flip and rental side by side</caption>
        <thead>
          <tr className="align-bottom">
            <td className="w-[30%]" />
            {SIDES.map((side) => (
              <th key={side} scope="col" className="pb-1.5 pl-2 text-right font-semibold">
                {result.stronger === side && <span className="block text-xs font-medium text-muted-foreground">Stronger option</span>}
                {SIDE_TEXT[side].name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row("Est. profit", (side) => (
            <>
              <Profit value={result[side]!.profit} />
              {SIDE_TEXT[side].per && <span className="text-xs font-normal text-muted-foreground">{SIDE_TEXT[side].per}</span>}
            </>
          ), true)}
          {row("Return", (side) => (
            <>
              <span className={cn("block text-lg leading-6 font-semibold", (result[side]!.return ?? 0) < 0 && "text-destructive")}>
                {result[side]!.return === null ? "None" : formatPercent(result[side]!.return)}
              </span>
              <span className="block text-xs font-normal text-muted-foreground">{side === "flip" ? "whole project" : "each year"}</span>
            </>
          ))}
          {row("Minimum", (side) => targetText(resolved.inputs, side))}
          {row("Cash needed", (side) => formatMoney(result[side]!.cashIn))}
          {row("Result", (side) => {
            const { qualified } = result[side]!;
            const Icon = qualified ? Check : Minus;
            return (
              <span className={cn("inline-flex items-center gap-1 text-sm whitespace-nowrap", qualified ? "text-good" : "text-muted-foreground")}>
                <Icon aria-hidden className="size-3.5 shrink-0" />
                {qualified ? "Qualified" : <>Below<span className="max-sm:sr-only"> minimum</span></>}
              </span>
            );
          })}
        </tbody>
      </table>
      {missing.map((side) => (
        <p key={side} className="mt-2 text-sm text-check">
          {SIDE_TEXT[side].name}: {whyNoScore(deal, side)}
        </p>
      ))}
    </div>
  );
}
