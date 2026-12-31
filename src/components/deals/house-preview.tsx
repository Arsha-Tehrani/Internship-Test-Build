"use client";

import { Drawer } from "@base-ui/react/drawer";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { AdjustedBadge, PendingBadge } from "@/components/app/badges";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { DataIssues, facts, FlagList, PendingNotice } from "@/components/house/flag-list";
import { SideComparison } from "@/components/house/side-comparison";
import { Button, buttonVariants } from "@/components/ui/button";
import { equityYield, formatMoney, formatPercent, preferenceText, recommend, type RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";
import { analysisHref, rankForDetail } from "@/components/house/draft";
import { cityOf, readState } from "./filter-deals";
import { PurchaseAdjustment } from "./price";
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
        <Drawer.Backdrop className="fixed inset-0 z-30 bg-overlay opacity-[calc(0.4*(1-var(--drawer-swipe-progress)))] transition-opacity duration-200 motion-reduce:transition-none data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 supports-[-webkit-touch-callout:none]:absolute supports-[-webkit-touch-callout:none]:min-h-dvh" />
        <Drawer.Viewport className="fixed inset-0 z-40 flex items-end md:items-stretch md:justify-end">
          <Drawer.Popup
            finalFocus={() => document.getElementById(openerId(shown?.listing.id ?? "")) ?? true}
            className={cn(
              "flex max-h-[88dvh] w-full transform-[translate(var(--drawer-swipe-movement-x,0px),var(--drawer-swipe-movement-y,0px))] flex-col rounded-t-2xl bg-card shadow-2xl outline-none",
              "transition-transform duration-200 motion-reduce:transition-none ease-[cubic-bezier(0.32,0.72,0,1)] data-swiping:duration-0 data-swiping:select-none",
              "data-ending-style:transform-[translateY(100%)] data-starting-style:transform-[translateY(100%)]",
              "md:h-full md:max-h-none md:max-w-lg md:rounded-none md:data-ending-style:transform-[translateX(100%)] md:data-starting-style:transform-[translateX(100%)]",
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

function Contents({ deal: shown }: { deal: RankedDeal }) {
  const { maxCash } = readState(useSearchParams());
  const deal = maxCash === null ? shown : rankForDetail(shown, [shown], maxCash);
  const { listing, resolved, flags, dataIssues } = deal;
  const rec = recommend(deal);
  return (
    <>
      <header className="flex items-start gap-3 px-4 pt-1 md:pt-4">
        <div className="min-w-0 flex-1 pt-1.5">
          <Drawer.Title className="text-lg leading-6 font-semibold wrap-anywhere">{listing.address}</Drawer.Title>
          <p className="text-sm text-muted-foreground">
            {cityOf(deal)} · <span className="font-medium text-foreground tabular-nums">Asking {formatMoney(listing.listPrice)}</span>
            <PurchaseAdjustment deal={deal} />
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
        <PendingNotice listing={listing} />
        <DataIssues issues={dataIssues} />
        <section className="rounded-lg bg-muted px-3 py-2.5 text-sm">
          {maxCash !== null && <p>Cash limit {formatMoney(maxCash)}</p>}
          {dataIssues.length > 0 ? <p>No recommendation until the data is verified.</p> : <>
            <h3 className="font-semibold">{preferenceText(rec.label)}</h3>
            <p className="mt-1">{rec.reason}</p>
          </>}
          <details>
            <summary className="cursor-pointer py-2 font-medium text-primary">How we compare holding and selling</summary>
            <dl className="space-y-1 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
              {[
                ["Resale value (ARV)", formatMoney(resolved.inputs.resaleValue)],
                ["Selling costs", formatMoney(deal.result.flip?.sellingCosts)],
                ["Net sale proceeds", formatMoney(rec.realizableEquity)],
                ["Annual rental profit", formatMoney(deal.result.rental?.profit)],
                ["Profit ÷ net proceeds", formatPercent(equityYield(deal.result.rental?.profit, rec.realizableEquity))],
                ["Expected appreciation", formatPercent(resolved.inputs.appreciation)],
                ["Annual hold return", formatPercent(rec.holdReturn)],
                ["Annual reinvestment return", formatPercent(rec.alternativeReturn)],
                ["Difference (percentage points)", rec.difference === null ? "–" : (rec.difference * 100).toFixed(2)],
                ["Recommendation", preferenceText(rec.label)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-muted-foreground">
              This simplified projection adds expected appreciation to rental profit as a share of net sale proceeds. Rankings use stress-adjusted scores, so the higher score can differ from the recommendation.
            </p>
          </details>
        </section>
        <SideComparison deal={deal} />
        {flags.length > 0 && (
          <section aria-label="Verify first" className="rounded-lg bg-check-soft p-3">
            <FlagList flags={flags} />
          </section>
        )}
      </Drawer.Content>

      <footer className="flex gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <ShortlistButton listing={listing} className="flex-1" />
        <Link href={analysisHref(listing.id, maxCash)} className={cn(buttonVariants(), "flex-1")}>
          Full analysis <ArrowRight aria-hidden />
        </Link>
      </footer>
    </>
  );
}
