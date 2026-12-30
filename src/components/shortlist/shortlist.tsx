"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AdjustedBadge, LabelBadge, PendingBadge, VerifyBadge } from "@/components/app/badges";
import { useDeals } from "@/components/app/deals-provider";
import { HouseScore } from "@/components/app/score";
import { Message, PageHeader, ReturnNote } from "@/components/app/states";
import { Button, buttonVariants } from "@/components/ui/button";
import type { RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { CompareTable } from "./compare-table";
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
  const picked = saved.filter((deal) => picks.includes(deal.listing.id));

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
      <PageHeader title="Shortlist">Houses you saved, best house score first.</PageHeader>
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
            <p className="mt-1 text-sm text-muted-foreground">
              A flip or rental <strong className="font-medium text-foreground">score</strong> of 50 meets your target. The house score combines the two.
              {saved.length > MAX_COMPARE && (
                <span id="compare-limit">
                  {" "}
                  You can compare {MAX_COMPARE} at a time. You have picked {picks.length}.
                </span>
              )}
            </p>
            <ul className="mt-3 divide-y rounded-xl border bg-card">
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
          <section aria-labelledby="compare-title" className="mt-10">
            <h2 id="compare-title" className="text-lg font-semibold">
              Compare
            </h2>
            {picked.length >= MIN_COMPARE ? (
              <>
                <ReturnNote className="mt-1 mb-3 max-w-prose text-sm text-muted-foreground" />
                <CompareTable deals={picked} />
              </>
            ) : (
              <div className="mt-2 rounded-xl border bg-card p-4">
                {saved.length < MIN_COMPARE ? (
                  <>
                    <p>You need one more saved house to compare.</p>
                    <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "mt-3")}>
                      Find another in Deals
                    </Link>
                  </>
                ) : (
                  <p>Pick at least {MIN_COMPARE} houses above to compare them.</p>
                )}
              </div>
            )}
          </section>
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
    <li className="p-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <HouseScore score={result.houseScore} size="md" className="w-24" />
        <div className="min-w-0 flex-1 basis-44">
          <h3>
            <Link
              href={`/house/${listing.id}`}
              className="inline-flex min-h-11 items-center rounded font-semibold text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {listing.address}
            </Link>
          </h3>
          <p className="-mt-2 text-sm text-muted-foreground">
            {listing.city}, {listing.state}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <LabelBadge label={result.label} />
            {listing.status === "Pending" && <PendingBadge />}
            <VerifyBadge flags={flags} />
            {resolved.adjusted && <AdjustedBadge />}
          </div>
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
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
          <Button variant="ghost" className="ml-auto" onClick={onRemove} aria-label={`Remove ${listing.address}`}>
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
