"use client";

import { ArrowLeft, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { AdjustedBadge, LabelBadge, PendingBadge, VerifyBadge } from "@/components/app/badges";
import { useDeals } from "@/components/app/deals-provider";
import { HouseScore } from "@/components/app/score";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { Message, ReturnNote } from "@/components/app/states";
import { buttonVariants } from "@/components/ui/button";
import { formatMoney, formatNumber, type HouseKey, type RankedDeal } from "@/lib/deal";
import { AssumedCosts, Estimates, fieldId } from "./estimates";
import { negotiationHint, whyThisScore } from "./explain";
import { Results } from "./results";
import { SummaryStrip } from "./summary-strip";

/** Focuses the slider, not the text box, so a phone keyboard doesn't cover the results. */
function goToField(key: HouseKey) {
  const field = document.getElementById(fieldId(key));
  field?.scrollIntoView({ block: "center" });
  field?.querySelector<HTMLInputElement>('input[type="range"]')?.focus({ preventScroll: true });
}

export function HouseDetail({ id }: { id: string }) {
  const { deals } = useDeals();
  const deal = deals.find((d) => d.listing.id === id);
  if (!deal) {
    return (
      <Message heading="h1" title="We can't find that house" action={<Link href="/" className={buttonVariants()}>See all deals</Link>}>
        The link may be old, or the house may be gone.
      </Message>
    );
  }
  return (
    <>
      <Link
        href="/"
        className="-mt-3 mb-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="size-4" /> All deals
      </Link>
      <Top deal={deal} total={deals.length} />
      <Flags deal={deal} />
      <SummaryStrip deal={deal} />
      <div className="mt-4 space-y-4">
        <Results deal={deal} onEdit={goToField} />
        <Estimates deal={deal} />
        <AssumedCosts deal={deal} />
      </div>
    </>
  );
}

function Top({ deal, total }: { deal: RankedDeal; total: number }) {
  const { listing, result, resolved, flags, rank } = deal;
  const { price } = resolved.details;
  const pending = listing.status === "Pending";
  const facts = [
    listing.propertyType,
    `${formatNumber(listing.beds)} ${listing.beds === 1 ? "bed" : "beds"}`,
    `${formatNumber(listing.baths)} ${listing.baths === 1 ? "bath" : "baths"}`,
    `${formatNumber(listing.sqft)} sqft`,
    `Built ${listing.yearBuilt}`,
  ];
  return (
    <header className="mb-4 grid gap-x-10 gap-y-5 rounded-xl border bg-card p-4 sm:p-6 md:grid-cols-[auto_1fr]">
      <div className="flex items-end gap-5 md:flex-col md:items-start">
        <HouseScore score={result.houseScore} size="xl" />
        <div className="space-y-1.5">
          <p className="text-sm font-medium">{rank === null ? "Not ranked" : `Ranked ${rank} of ${total}`}</p>
          <div className="flex flex-wrap gap-1.5">
            <LabelBadge label={result.label} />
            {pending && <PendingBadge />}
            <VerifyBadge flags={flags} />
            {resolved.adjusted && <AdjustedBadge />}
          </div>
        </div>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{listing.address}</h1>
            <p className="text-muted-foreground">
              {listing.city}, {listing.state} {listing.zip}
            </p>
          </div>
          <ShortlistButton listing={listing} />
        </div>
        <p className="mt-3">
          <span className="text-xl font-semibold tabular-nums">{price.value === null ? "Price missing" : formatMoney(price.value)}</span>
          {price.source === "house" && <span className="ml-2 text-sm text-changed">Your price. Listed at {formatMoney(price.original)}.</span>}
        </p>
        <ul className="mt-1 flex flex-wrap gap-x-4 text-muted-foreground">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        <p className="mt-4 max-w-prose text-lg leading-snug text-pretty">{whyThisScore(deal)}</p>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          <strong className="font-medium text-foreground">
            Listed {listing.daysListed} {listing.daysListed === 1 ? "day" : "days"}.
          </strong>{" "}
          {pending ? "Another buyer already has an offer in." : negotiationHint(listing.daysListed)} This isn&apos;t part of the score.
        </p>
        <div className="mt-4 max-w-prose space-y-1 border-t pt-3">
          <p className="text-sm text-muted-foreground">
            <strong className="font-medium text-foreground">Score</strong> goes up to 99, and 50 means the return meets your target. The house
            score is the better of flip and rental, plus some credit for the other one.
          </p>
          <ReturnNote />
        </div>
      </div>
    </header>
  );
}

function Flags({ deal }: { deal: RankedDeal }) {
  if (deal.flags.length === 0) return null;
  return (
    <section aria-labelledby="flags-title" className="mb-4 rounded-xl border bg-check-soft p-4 sm:px-6">
      <h2 id="flags-title" className="flex items-center gap-2 font-semibold text-check">
        <TriangleAlert aria-hidden className="size-4" /> Verify before you rely on this
      </h2>
      <ul className="mt-2 grid gap-x-10 gap-y-2 md:grid-cols-2">
        {deal.flags.map((flag) => (
          <li key={flag.id}>
            <strong className="font-medium">{flag.title}.</strong> {flag.detail}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">The limits behind these are our own judgment calls, such as over 40% for a flip or 11% for a rental. They don&apos;t change the score.</p>
    </section>
  );
}
