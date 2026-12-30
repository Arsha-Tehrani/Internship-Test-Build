import { Check, Clock, Minus, Pencil, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DealLabel, Flag } from "@/lib/deal";
import { LABEL_TEXT } from "./score";

/** Every badge has an icon and words, so none of them depends on color. */
export function LabelBadge({ label }: { label: DealLabel }) {
  const meets = label === "both" || label === "flip" || label === "rental";
  return (
    <Badge className={meets ? "bg-good-soft text-good" : "bg-muted text-muted-foreground"}>
      {meets ? <Check aria-hidden /> : <Minus aria-hidden />}
      {LABEL_TEXT[label]}
    </Badge>
  );
}

export function VerifyBadge({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) return null;
  return (
    <Badge className="bg-check-soft text-check">
      <TriangleAlert aria-hidden />
      Verify<span className="sr-only">: {flags.map((f) => f.title).join(", ")}</span>
    </Badge>
  );
}

export function AdjustedBadge() {
  return (
    <Badge className="bg-changed-soft text-changed">
      <Pencil aria-hidden />
      Adjusted
    </Badge>
  );
}

export function PendingBadge() {
  return (
    <Badge variant="outline">
      <Clock aria-hidden />
      Pending
    </Badge>
  );
}
