import { Check, Minus } from "lucide-react";
import { Profit } from "@/components/app/profit";
import { SIDE_TEXT } from "@/components/app/side-text";
import { formatMoney, formatPercent, SIDES, stressTest, type Deal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { whyNoScore, type Side } from "./explain";

/** What happens to each option when things go worse. Reads the numbers, never changes them. */
export function StressSection({ deal }: { deal: Deal }) {
  return (
    <>
      <p className="mb-3 max-w-prose text-sm text-muted-foreground">
        The last row combines all three changes. Its score earns 20% of the adjusted score.
        Smaller amounts show the change in profit. Each row checks the return minimum before cash limits.
      </p>
      <div className="grid items-start gap-x-10 gap-y-5 lg:grid-cols-2">
        {SIDES.map((side) => (
          <Table key={side} deal={deal} side={side} />
        ))}
      </div>
    </>
  );
}

function Table({ deal, side }: { deal: Deal; side: Side }) {
  const test = stressTest(deal.resolved.inputs, side);
  const { name, per } = SIDE_TEXT[side];
  if (!test) return <p className="rounded-lg bg-muted p-3 text-sm">{name}: {whyNoScore(deal, side)}</p>;
  return (
    <section aria-label={`${name} stress test`}>
      <h4 className="font-semibold">{name}</h4>
      <p className="mb-1 text-sm">{test.observation}</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-right text-xs text-muted-foreground">
            <th scope="col" className="py-1 text-left font-normal">What if</th>
            <th scope="col" className="py-1 pl-2 font-normal">Profit{per}</th>
            <th scope="col" className="py-1 pl-2 font-normal">Return</th>
          </tr>
        </thead>
        <tbody>
          {test.rows.map((row, index) => {
            const Icon = row.qualified ? Check : Minus;
            return (
              <tr key={row.name} className="border-t align-top tabular-nums">
                <th scope="row" className={cn("py-1.5 pr-1 text-left", index === 0 || index === test.rows.length - 1 ? "font-medium" : "font-normal")}>{row.name}</th>
                <td className="py-1.5 pl-2 text-right font-medium whitespace-nowrap">
                  <Profit value={row.profit} />
                  {index > 0 && <span className="block text-xs font-normal text-muted-foreground">{formatMoney(row.difference)}</span>}
                </td>
                <td className="py-1.5 pl-2 text-right font-medium whitespace-nowrap">
                  <span className={cn(row.return < 0 && "text-destructive")}>{formatPercent(row.return, !row.qualified && formatPercent(row.return) === formatPercent(deal.resolved.inputs[side === "flip" ? "flipTarget" : "rentalTarget"]) ? 2 : 1)}</span>
                  <span className={cn("flex items-center justify-end gap-0.5 text-xs whitespace-nowrap", row.qualified ? "text-good" : "font-normal text-muted-foreground")}>
                    <Icon aria-hidden className="size-3" />
                    {/* 7.96% shows as 8.0%, so say why it still misses an 8% minimum. */}
                    {row.qualified ? "Meets min." : formatPercent(row.return) === formatPercent(deal.resolved.inputs[side === "flip" ? "flipTarget" : "rentalTarget"]) ? "Just below" : "Below"}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
