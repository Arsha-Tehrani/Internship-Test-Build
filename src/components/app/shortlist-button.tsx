"use client";

import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Listing } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { useDeals } from "./deals-provider";

/** `iconOnly` is for cards and rows, where one tap has to be enough and there is no room for words. */
export function ShortlistButton({ listing, iconOnly = false, className }: { listing: Listing; iconOnly?: boolean; className?: string }) {
  const { shortlist, toggleShortlist } = useDeals();
  const saved = shortlist.includes(listing.id);
  return (
    <Button
      variant={iconOnly ? "ghost" : "outline"}
      size={iconOnly ? "icon" : "default"}
      className={cn(saved && "text-primary", !iconOnly && "bg-card", className)}
      aria-pressed={saved}
      aria-label={`Shortlist ${listing.address}`}
      onClick={() => toggleShortlist(listing.id)}
    >
      <Bookmark aria-hidden className={cn(iconOnly && "size-5!", saved && "fill-current")} />
      {!iconOnly && (saved ? "Shortlisted" : "Shortlist")}
    </Button>
  );
}
