import type { Metadata } from "next";
import { Shortlist } from "@/components/shortlist/shortlist";

export const metadata: Metadata = { title: "Shortlist" };

export default function Page() {
  return <Shortlist />;
}
