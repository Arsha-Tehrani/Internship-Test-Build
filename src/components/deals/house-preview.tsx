"use client";

import { Drawer } from "@base-ui/react/drawer";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { AdjustedBadge, PendingBadge } from "@/components/app/badges";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { facts, FlagList } from "@/components/house/flag-list";
import { SideComparison } from "@/components/house/side-comparison";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatMoney, type RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { cityOf } from "./filter-deals";
import { openerId } from "./house-link";

const WIDE = "(width >= 48rem)";
const onWidth = (tell: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};
const useWide = () => useSyncExternalStore(onWidth, () => window.matchMedia(WIDE).matches, () => false);

/** A quick look without leaving the list. A sheet from the bottom on a phone, a panel from the right on a wide screen. */
export function HousePreview({ deal, onClose }: { deal: RankedDeal | null; onClose(): void }) {
  const wide = useWide();
  // Keeps the last house on screen while the sheet slides away.
  const [shown, setShown] = useState(deal);
  if (deal !== null && deal !== shown) setShown(deal);

  return (
    <Drawer.Root open={deal !== null} onOpenChange={(open) => !open && onClose()} swipeDirection={wide ? "right" : "down"}>
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-30 bg-foreground opacity-[calc(0.4*(1-var(--drawer-swipe-progress)))] transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 supports-[-webkit-touch-callout:none]:absolute supports-[-webkit-touch-callout:none]:min-h-dvh" />
        <Drawer.Viewport className="fixed inset-0 z-40 flex items-end md:items-stretch md:justify-end">
          <Drawer.Popup
            finalFocus={() => document.getElementById(openerId(shown?.listing.id ?? "")) ?? true}
            className={cn(
              "flex max-h-[88dvh] w-full transform-[translate(var(--drawer-swipe-movement-x,0px),var(--drawer-swipe-movement-y,0px))] flex-col rounded-t-2xl bg-card shadow-2xl outline-none",
              "transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-swiping:duration-0 data-swiping:select-none",
              "data-ending-style:transform-[translateY(100%)] data-starting-style:transform-[translateY(100%)]",
              "md:h-full md:max-h-none md:max-w-md md:rounded-none md:data-ending-style:transform-[translateX(100%)] md:data-starting-style:transform-[translateX(100%)]",
            )}
          >
            <div aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-input/60 md:hidden" />
            {shown && <Contents deal={shown} />}
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function Contents({ deal }: { deal: RankedDeal }) {
  const { listing, resolved, flags } = deal;
  const { price } = resolved.details;
  return (
    <>
      <header className="flex items-start gap-3 px-4 pt-1 md:pt-4">
        <div className="min-w-0 flex-1 pt-1.5">
          <Drawer.Title className="text-lg leading-6 font-semibold">{listing.address}</Drawer.Title>
          <p className="text-sm text-muted-foreground">
            {cityOf(deal)} · <span className="font-medium text-foreground tabular-nums">{price.value === null ? "No price" : formatMoney(price.value)}</span>
            {price.source === "house" && ` (listed at ${formatMoney(price.original)})`}
          </p>
        </div>
        <Drawer.Close render={<Button variant="ghost" size="icon" className="-mr-2 shrink-0" aria-label="Close" />}>
          <X aria-hidden className="size-5!" />
        </Drawer.Close>
      </header>

      <Drawer.Content className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {[...facts(listing), `${listing.daysListed} ${listing.daysListed === 1 ? "day" : "days"} listed`].join(" · ")}
          </p>
          {(listing.status === "Pending" || resolved.adjusted) && (
            <p className="mt-1 flex gap-3">
              {listing.status === "Pending" && <PendingBadge />}
              {resolved.adjusted && <AdjustedBadge />}
            </p>
          )}
        </div>
        <SideComparison deal={deal} />
        {flags.length > 0 && (
          <section aria-label="Verify first" className="rounded-lg bg-check-soft p-3">
            <FlagList flags={flags} />
          </section>
        )}
      </Drawer.Content>

      <footer className="flex gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <ShortlistButton listing={listing} className="flex-1" />
        <Link href={`/house/${listing.id}`} className={cn(buttonVariants(), "flex-1")}>
          Full analysis <ArrowRight aria-hidden />
        </Link>
      </footer>
    </>
  );
}
