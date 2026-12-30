import type { Side } from "@/lib/deal";

/** What each option's numbers are called, the same on every page. A flip is one project, a rental repeats every year. */
export const SIDE_TEXT: Record<Side, { name: string; profit: string; rate: string; per: string; minimum: string }> = {
  flip: { name: "Flip", profit: "Flip profit", rate: "Flip ROI", per: "", minimum: "minimum flip ROI" },
  rental: { name: "Rental", profit: "Rental profit", rate: "Yearly return", per: "/yr", minimum: "minimum rental return" },
};
