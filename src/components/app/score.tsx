import { formatScore, type DealLabel } from "@/lib/deal";
import { cn } from "@/lib/utils";

const SIZES = {
  xl: "text-7xl sm:text-8xl",
  lg: "text-6xl",
  md: "text-4xl",
};

/** The number everything else on a card is smaller than. */
export function HouseScore({ score, size = "lg", className }: { score: number | null; size?: keyof typeof SIZES; className?: string }) {
  return (
    <div className={cn("shrink-0 whitespace-nowrap", className)}>
      <div data-testid="house-score" className={cn("leading-none font-semibold tracking-tight tabular-nums", SIZES[size])}>
        {score === null ? <span className="text-xl tracking-normal">Needs data</span> : formatScore(score)}
      </div>
      <div className="mt-1 text-sm text-muted-foreground">House score</div>
    </div>
  );
}

/**
 * The one visual idea in the app: a flip or rental score as a bar with a mark in the middle.
 * The middle is 50, which is exactly Maya's target. Past the mark means it meets the target.
 */
export function TargetBar({ score, name, className }: { score: number | null; name: string; className?: string }) {
  const meets = score !== null && score >= 50;
  const text = score === null ? "needs data" : `${formatScore(score)} out of 100, ${meets ? "meets" : "misses"} your target`;
  return (
    <div role="img" aria-label={`${name} score: ${text}`} className={cn("relative h-2 rounded-full bg-muted", className)}>
      <div
        className={cn("h-full rounded-full", meets ? "bg-good" : "bg-muted-foreground/50")}
        style={{ width: `${Math.min(100, Math.max(0, score ?? 0))}%` }}
      />
      <div className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded bg-foreground" />
    </div>
  );
}

export const LABEL_TEXT: Record<DealLabel, string> = {
  both: "Works both ways",
  flip: "Flip only",
  rental: "Rental only",
  neither: "Misses both targets",
  "needs-data": "Needs data",
};
