import { Check, Clock, Minus, Pencil, TriangleAlert } from "lucide-react";
import { formatGap, formatPercent, type DealLabel, type Flag, type FlipResult, type RentalResult } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { LABEL_TEXT } from "./score";

/** An icon and words, so nothing here depends on color. Plain text, not a pill, so a list of them stays calm. */
function Note({ icon: Icon, className, children }: { icon: typeof Check; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1 text-sm font-medium whitespace-nowrap", className)}>
      <Icon aria-hidden className="size-3.5 shrink-0 self-center" />
      <span>{children}</span>
    </span>
  );
}

export function LabelBadge({ label }: { label: DealLabel }) {
  const qualifies = label === "both" || label === "flip" || label === "rental";
  return (
    <Note icon={label === "needs-data" ? TriangleAlert : qualifies ? Check : Minus}
      className={cn("rounded-md px-2 py-0.5", label === "needs-data" ? "bg-check-soft text-check" : qualifies ? "bg-good-soft text-good" : "bg-muted text-muted-foreground")}>
      {LABEL_TEXT[label]}
    </Note>
  );
}

/** "43.1 points above your 10% minimum" */
export function GapNote({ result, minimum, minimumText }: { result: FlipResult | RentalResult; minimum: number | null; minimumText: string }) {
  if (result.return === null || minimum === null) return null;
  return (
    <Note icon={result.qualified ? Check : Minus} className={cn("whitespace-normal", result.qualified ? "text-good" : "text-muted-foreground")}>
      <span className="sr-only">{result.qualified ? "Qualified: " : "Below minimum: "}</span>
      {formatGap(result.return, minimum, result.qualified)} your {minimumText} minimum
    </Note>
  );
}

/** The return, marked as reaching the minimum or not. null when the house has data to verify first. */
export function Rate({ value, qualified, className }: { value: number | null; qualified: boolean | null; className?: string }) {
  if (value === null) return <span className={className}>Needs data</span>;
  return (
    <span className={cn("inline-flex items-baseline gap-1 tabular-nums", value < 0 ? "text-destructive" : qualified && "text-good", className)}>
      {qualified && <Check aria-hidden className="size-3.5 shrink-0 self-center" />}
      {formatPercent(value)}
      <span className="sr-only">{qualified === null ? ", not confirmed" : qualified ? ", qualified" : ", below minimum"}</span>
    </span>
  );
}

export function VerifyBadge({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) return null;
  return (
    <Note icon={TriangleAlert} className="text-check">
      {flags.length} to verify<span className="sr-only">: {flags.map((f) => f.title).join(", ")}</span>
    </Note>
  );
}

export function AdjustedBadge() {
  return (
    <Note icon={Pencil} className="text-changed">
      Adjusted
    </Note>
  );
}

export function PendingBadge() {
  return (
    <Note icon={Clock} className="text-changed">
      Pending
    </Note>
  );
}
