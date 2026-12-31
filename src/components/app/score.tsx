import type { DealLabel } from "@/lib/deal";

export const LABEL_TEXT: Record<DealLabel, string> = {
  both: "Qualifies both ways",
  flip: "Qualifies as a flip",
  rental: "Qualifies as a rental",
  neither: "Below minimum",
  "needs-data": "Verify data",
};
