"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AdjustedBadge, LabelBadge, PendingBadge, Rate, VerifyBadge } from "@/components/app/badges";
import { PendingLine } from "@/components/house/flag-list";
import { CompareBar } from "@/components/app/compare-bar";
import { useDeals } from "@/components/app/deals-provider";
import { Profit } from "@/components/app/profit";
import { SIDE_TEXT } from "@/components/app/side-text";
import { Message, PageHeader } from "@/components/app/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { priceDifference, Recommendation } from "@/components/compare/recommendation";
import { formatMoney, SIDES, type RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { chosenAfterRemoval, currentPicks, MAX_COMPARE, MIN_COMPARE, togglePick } from "./picks";

/** Kept while the app is open, so opening a house and coming back doesn't lose her picks. */
let lastChosen: string[] | null = null;

export function Shortlist() {
  const { deals, shortlist, toggleShortlist } = useDeals();
  const [chosen, setChosen] = useState(lastChosen);
  /** The house she tried to add when there was no room. */
  const [refused, setRefused] = useState<string | null>(null);
  const [removed, setRemoved] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  const saved = deals.filter((deal) => shortlist.includes(deal.listing.id));
  const savedIds = saved.map((deal) => deal.listing.id);
  const picks = currentPicks(savedIds, chosen);

  useEffect(() => {
    lastChosen = chosen;
  }, [chosen]);

  const toggle = (id: string) => {
    const next = togglePick(picks, id);
    if (next) setChosen(next);
    setRefused(next ? null : id);
  };
  const remove = (deal: RankedDeal) => {
    setChosen(chosenAfterRemoval(savedIds, chosen, deal.listing.id));
    setRefused(null);
    setRemoved(`${deal.listing.address} was removed.`);
    toggleShortlist(deal.listing.id);
    // The button is about to disappear, so give the keyboard somewhere to be.
    heading.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <PageHeader title="Shortlist">Saved houses, ordered by overall rank. Select two or three to compare.</PageHeader>
      <p role="status" className="sr-only">
        {removed}
      </p>
      {saved.length === 0 ? (
        <Message title="No houses saved yet" action={<Link href="/" className={buttonVariants()}>See all deals</Link>}>
          Press Shortlist on any house to save it here. Save two or more to compare them.
        </Message>
      ) : (
        <>
          <section aria-labelledby="saved-title">
            <h2 id="saved-title" ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">
              {saved.length} saved {saved.length === 1 ? "house" : "houses"}
            </h2>
            {saved.length > MAX_COMPARE && (
              <p id="compare-limit" className="text-sm text-muted-foreground">
                You can compare {MAX_COMPARE} at a time. You have picked {picks.length}.
              </p>
            )}
            <ul className="-mx-4 mt-2 divide-y border-y bg-card sm:mx-0 sm:rounded-xl sm:border">
              {saved.map((deal) => (
                <SavedHouse
                  key={deal.listing.id}
                  deal={deal}
                  canCompare={saved.length >= MIN_COMPARE}
                  picked={picks.includes(deal.listing.id)}
                  full={picks.length >= MAX_COMPARE}
                  refused={refused === deal.listing.id}
                  onToggle={() => toggle(deal.listing.id)}
                  onRemove={() => remove(deal)}
                />
              ))}
            </ul>
          </section>
          {picks.length < MIN_COMPARE && (
            <p className="mt-4">
              {saved.length < MIN_COMPARE ? (
                <>
                  You need one more saved house to compare.
                  <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "mt-3 flex w-fit bg-card")}>
                    Find another in Deals
                  </Link>
                </>
              ) : (
                `Pick at least ${MIN_COMPARE} houses to compare them.`
              )}
            </p>
          )}
          <CompareBar ids={picks} />
        </>
      )}
    </>
  );
}

function SavedHouse({ deal, canCompare, picked, full, refused, onToggle, onRemove }: {
  deal: RankedDeal; canCompare: boolean; picked: boolean; full: boolean; refused: boolean; onToggle(): void; onRemove(): void;
}) {
  const { listing, result, resolved, flags } = deal;
  const blocked = full && !picked;
  return (
    <li className={cn("px-4 py-4 motion-safe:transition-colors motion-safe:duration-200 sm:px-5", picked && canCompare && "bg-primary/[0.025]")}>
      <div className="grid items-start gap-x-6 gap-y-3 md:grid-cols-2 lg:grid-cols-[1fr_1fr_14rem]">
        <div className="min-w-0">
          <h3>
            <Link
              href={`/house/${listing.id}?from=shortlist`}
              className="inline-flex min-h-11 items-center rounded font-semibold text-primary underline-offset-4 hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {listing.address}
            </Link>
          </h3>
          <p className="-mt-2 text-sm text-muted-foreground">
            {listing.city}, {listing.state} · {deal.rank == null ? "Unranked" : `Overall #${deal.rank}`}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <LabelBadge label={result.label} />
            {listing.status === "Pending" && <PendingBadge />}
            <VerifyBadge flags={flags} />
            {resolved.adjusted && <AdjustedBadge />}
          </div>
          {listing.status === "Pending" && <p className="mt-1"><PendingLine /></p>}
        </div>
        <dl className="grid grid-cols-2 gap-3 md:pt-2">
          <div>
            <dt className="text-xs text-muted-foreground">Asking price</dt>
            <dd className="font-semibold tabular-nums">{formatMoney(listing.listPrice)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Assumed purchase price</dt>
            <dd className="font-semibold tabular-nums">{formatMoney(resolved.inputs.price)}</dd>
            <dd className="text-xs text-muted-foreground">{priceDifference(deal)}</dd>
          </div>
          {SIDES.map((side) => {
            const found = result[side];
            return (
              <div key={side}>
                <dt className="text-xs text-muted-foreground">{SIDE_TEXT[side].profit} · {side === "flip" ? "project" : "annual"}</dt>
                <dd className="font-semibold tabular-nums">
                  {found ? (
                    <>
                      <Profit value={found.profit} />
                      <span className="text-xs font-normal text-muted-foreground">{SIDE_TEXT[side].per}</span>
                      <Rate value={found.return} qualified={deal.dataIssues.length ? null : found.qualified} className="mt-0.5 flex text-sm font-medium" />
                    </>
                  ) : (
                    "Needs data"
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className="md:col-span-2 lg:col-span-1 lg:pt-2">
          <Recommendation deal={deal} />
        </div>
        <div className="flex items-center justify-between gap-2 border-t pt-1 md:col-span-2 md:justify-end lg:col-span-3">
          {canCompare && (
            <label className={cn("flex min-h-11 cursor-pointer items-center gap-2.5 pr-3 font-medium", blocked && "text-muted-foreground")}>
              <input
                type="checkbox"
                checked={picked}
                aria-describedby={blocked ? "compare-limit" : undefined}
                onChange={onToggle}
                className="size-5 accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring"
              />
              Compare<span className="sr-only"> {listing.address}</span>
            </label>
          )}
          <Button variant="ghost" className="min-h-11" onClick={onRemove} aria-label={`Remove ${listing.address}`}>
            <X aria-hidden /> Remove
          </Button>
        </div>
      </div>
      {refused && blocked && (
        <p role="alert" className="mt-1 text-sm font-medium">
          You can only compare {MAX_COMPARE} at a time. Untick another house to add this one.
        </p>
      )}
    </li>
  );
}
