"use client";

import { useDeals } from "@/components/app/deals-provider";
import { LabelBadge } from "@/components/app/badges";
import { HouseScore, TargetBar } from "@/components/app/score";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { PageHeader } from "@/components/app/states";

/** Phase 1 stand-in that proves the shell works. Replaced by the Deals page. */
export default function DealsPage() {
  const { deals } = useDeals();
  return (
    <>
      <PageHeader title="Deals" />
      <ul className="space-y-3">
        {deals.map(({ listing, result, rank }) => (
          <li key={listing.id} className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4">
            <span>{rank}</span>
            <HouseScore score={result.houseScore} />
            <TargetBar name="Flip" score={result.flip?.score ?? null} className="w-32" />
            <LabelBadge label={result.label} />
            {listing.address}
            <ShortlistButton listing={listing} />
          </li>
        ))}
      </ul>
    </>
  );
}
