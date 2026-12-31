"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useDeals } from "@/components/app/deals-provider";
import { Segmented } from "@/components/app/segmented";
import { SIDE_TEXT } from "@/components/app/side-text";
import { Message, ReturnNote } from "@/components/app/states";
import { currentPicks, MAX_COMPARE, MIN_COMPARE } from "@/components/shortlist/picks";
import { buttonVariants } from "@/components/ui/button";
import { SIDES, type Side } from "@/lib/deal";
import { CompareTable } from "./compare-table";

const OPTIONS = SIDES.map((side) => ({ value: side, text: SIDE_TEXT[side].name }));

/** The houses are in the address, so a refresh keeps them. Without any, the best saved ones are compared. */
export function Compare() {
  const { deals, shortlist } = useDeals();
  const asked = useSearchParams().get("houses")?.split(",") ?? null;
  const saved = deals.map((deal) => deal.listing.id).filter((id) => shortlist.includes(id));
  const ids = asked ?? currentPicks(saved, null);
  const picked = deals.filter((deal) => ids.includes(deal.listing.id)).slice(0, MAX_COMPARE);

  const [side, setSide] = useState<Side>("flip");

  if (picked.length < MIN_COMPARE) {
    return (
      <Message heading="h1" title="Pick two houses to compare" action={<Link href="/" className={buttonVariants()}>See all deals</Link>}>
        Shortlist two or more houses first. You can compare up to {MAX_COMPARE} at a time.
      </Message>
    );
  }
  return (
    <>
      <Link
        href="/shortlist"
        className="-mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="size-4" /> Shortlist
      </Link>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Compare {picked.length} houses</h1>
        <Segmented<Side> label="Compare as" value={side} options={OPTIONS} onChange={setSide} className="w-full sm:w-52" />
      </div>
      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        {side === "flip" ? "Flip profit and ROI cover the full project." : "Rental profit and return cover one year."} Overall rank includes both strategies.
      </p>
      <CompareTable deals={picked} side={side} />
      <ReturnNote className="mt-3 max-w-prose text-sm text-muted-foreground" />
    </>
  );
}
