import { formatScore, type DealLabel } from "@/lib/deal";
import { cn } from "@/lib/utils";

/**
 * A flip or rental score as a bar with a mark in the middle. The middle is 50, which is exactly the minimum.
 * `qualified` comes from the return, because a score of 49.9 also shows as 50.
 */
export function TargetBar({ score, name, qualified, className }: { score: number; name: string; qualified: boolean; className?: string }) {
  return (
    <div
      role="img"
      aria-label={`${name} score: ${formatScore(score)} out of 99, ${qualified ? "reaches" : "is below"} your minimum`}
      className={cn("relative h-2 rounded-full bg-muted", className)}
    >
      <div className={cn("h-full rounded-full", qualified ? "bg-good" : "bg-muted-foreground/50")} style={{ width: `${Math.min(100, Math.max(0, score))}%` }} />
      <div className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded bg-foreground" />
    </div>
  );
}

export const LABEL_TEXT: Record<DealLabel, string> = {
  both: "Qualifies both ways",
  flip: "Qualifies as a flip",
  rental: "Qualifies as a rental",
  neither: "Below minimum",
  "needs-data": "Needs data",
};
