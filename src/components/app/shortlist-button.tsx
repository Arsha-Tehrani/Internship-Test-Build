"use client";

import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Listing } from "@/lib/deal";
import { useDeals } from "./deals-provider";

export function ShortlistButton({ listing, className }: { listing: Listing; className?: string }) {
  const { shortlist, toggleShortlist } = useDeals();
  const saved = shortlist.includes(listing.id);
  return (
    <Button
      variant={saved ? "secondary" : "outline"}
      className={className}
      aria-pressed={saved}
      aria-label={`Shortlist ${listing.address}`}
      onClick={() => toggleShortlist(listing.id)}
    >
      <Bookmark aria-hidden className={saved ? "fill-current" : undefined} />
      {saved ? "Shortlisted" : "Shortlist"}
    </Button>
  );
}
