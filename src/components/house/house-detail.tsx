"use client";

import { ArrowLeft, PencilLine } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdjustedBadge, LabelBadge, PendingBadge } from "@/components/app/badges";
import { useDeals } from "@/components/app/deals-provider";
import { Disclosure, DisclosureGroup } from "@/components/app/disclosure";
import { Profit } from "@/components/app/profit";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { SourceList } from "@/components/app/source-links";
import { Message, ReturnNote } from "@/components/app/states";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  COST_KEYS, FLIP_INPUTS, formatMoney, formatScore, RENTAL_INPUTS, settingKeyFor, type HouseKey, type RankedDeal, type SettingKey, type Side,
} from "@/lib/deal";
import { FlipBreakdown, MarketScores, RentalBreakdown, ScoreExplained } from "./breakdowns";
import { AssumedCosts, Estimates, fieldId } from "./estimates";
import { negotiationHint, whyThisScore } from "./explain";
import { facts, FlagList } from "./flag-list";
import { OfferSection } from "./offer-section";
import { SideComparison } from "./side-comparison";
import { StressSection } from "./stress-section";
import { SummaryStrip } from "./summary-strip";

/** Focuses the slider, not the text box, so a phone keyboard doesn't cover the results. */
function goToField(key: HouseKey) {
  const field = document.getElementById(fieldId(key));
  const row = field?.closest("details");
  if (row) row.open = true;
  field?.scrollIntoView({ block: "center" });
  field?.querySelector<HTMLInputElement>('input[type="range"]')?.focus({ preventScroll: true });
}

/** The option a value matters to, when it is only one of them. */
function onlySide(key: HouseKey): Side | null {
  const flip = (FLIP_INPUTS as readonly HouseKey[]).includes(key);
  const rental = (RENTAL_INPUTS as readonly HouseKey[]).includes(key);
  return flip === rental ? null : flip ? "flip" : "rental";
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
  return <Analysis key={id} deal={deal} total={deals.length} />;
}

function Analysis({ deal, total }: { deal: RankedDeal; total: number }) {
  /** The option the results strip shows. Starts with the stronger one. */
  const [side, setSide] = useState<Side>(deal.side ?? "flip");
  const onTouch = (key: HouseKey) => setSide((now) => onlySide(key) ?? now);
  const changedCosts = COST_KEYS.filter((key) => deal.resolved.details[key].source === "house").length;
  const settingKeys = COST_KEYS.map((key) => settingKeyFor(key, deal.listing.state)).filter((key): key is SettingKey => key !== null);

  return (
    <>
      <Top deal={deal} total={total} />
      <div className="mt-3 space-y-3">
        <div className="grid items-start gap-3 lg:grid-cols-[1.4fr_1fr]">
          <section aria-labelledby="outlook-title" className="rounded-xl border bg-card p-4">
            <h2 id="outlook-title" className="font-semibold">
              Investment outlook
            </h2>
            <SideComparison deal={deal} className="mt-1" />
            <p className="mt-1 border-t pt-2.5 text-sm">{whyThisScore(deal)}</p>
            <Button variant="outline" className="mt-3 bg-card" onClick={() => goToField("price")}>
              <PencilLine aria-hidden /> Change the estimates
            </Button>
          </section>

          <div className="space-y-3">
            {deal.flags.length > 0 && (
              <section aria-labelledby="flags-title" className="rounded-xl bg-check-soft p-4">
                <h2 id="flags-title" className="mb-2 font-semibold">
                  Verify first
                </h2>
                <FlagList flags={deal.flags} />
                <details className="mt-1 text-sm">
                  <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded font-medium text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring">
                    Where these limits come from
                  </summary>
                  <p className="max-w-prose">
                    They are our own judgment calls, and they never change a number, the ranking or what qualifies.
                  </p>
                  <Link
                    href="/settings#warnings"
                    className="inline-flex min-h-11 items-center rounded font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    Change the levels for high returns
                  </Link>
                </details>
              </section>
            )}

            <OfferSection deal={deal} />
          </div>
        </div>

        <DisclosureGroup>
          <Disclosure title="Stress test" summary="If things go worse">
            <StressSection deal={deal} />
          </Disclosure>
          <Disclosure title="Flip calculation" summary={deal.result.flip ? <Profit value={deal.result.flip.profit} /> : "Needs data"}>
            <FlipBreakdown deal={deal} onEdit={goToField} />
          </Disclosure>
          <Disclosure title="Rental calculation" summary={deal.result.rental ? <><Profit value={deal.result.rental.profit} /> a year</> : "Needs data"}>
            <RentalBreakdown deal={deal} onEdit={goToField} />
          </Disclosure>
        </DisclosureGroup>

        {/* The strip sticks only inside this box, so it is there while she changes numbers and gone everywhere else. */}
        <div className="rounded-xl border bg-card max-md:-mx-4 max-md:rounded-none max-md:border-x-0 max-md:px-4">
          <SummaryStrip deal={deal} side={side} onSide={setSide} />
          <div className="max-md:-mx-4">
            <Estimates deal={deal} onTouch={onTouch} />
            <div className="border-t">
              <Disclosure title="Costs we assumed" summary={changedCosts > 0 ? `${changedCosts} changed` : "Averages you can change"}>
                <AssumedCosts deal={deal} onTouch={onTouch} />
              </Disclosure>
            </div>
          </div>
        </div>

        <DisclosureGroup>
          <Disclosure title="Compared with the market" summary="National averages">
            <MarketScores deal={deal} />
          </Disclosure>
          <Disclosure title="How the score works" summary={`House score ${formatScore(deal.result.houseScore)}`}>
            <ScoreExplained deal={deal} />
          </Disclosure>
          <Disclosure title="Sources" summary="Where the averages are from">
            <ReturnNote className="mb-2 max-w-prose text-sm text-muted-foreground" />
            <SourceList keys={[...settingKeys, "flipTypical", "rentalTypical"]} />
          </Disclosure>
        </DisclosureGroup>
      </div>
    </>
  );
}

function Top({ deal, total }: { deal: RankedDeal; total: number }) {
  const { listing, result, resolved, rank } = deal;
  const { price } = resolved.details;
  const pending = listing.status === "Pending";
  return (
    <header>
      <Link
        href="/"
        className="-mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="size-4" /> All deals
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl leading-7 font-semibold tracking-tight sm:text-2xl">{listing.address}</h1>
          <p className="text-muted-foreground">
            {listing.city}, {listing.state} {listing.zip}
          </p>
        </div>
        <ShortlistButton listing={listing} />
      </div>
      <p className="mt-1.5">
        <span className="text-lg font-semibold tabular-nums">{price.value === null ? "Price missing" : formatMoney(price.value)}</span>
        {price.source === "house" && <span className="ml-2 text-sm text-changed">Your price. Listed at {formatMoney(price.original)}.</span>}
      </p>
      <p className="text-sm text-muted-foreground">{facts(listing).join(" · ")}</p>
      <p className="mt-0.5 max-w-prose text-sm text-muted-foreground">
        <span className="font-medium text-foreground">
          Listed {listing.daysListed} {listing.daysListed === 1 ? "day" : "days"}.
        </span>{" "}
        {pending ? "Another buyer already has an offer in." : negotiationHint(listing.daysListed)}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <LabelBadge label={result.label} />
        {pending && <PendingBadge />}
        {resolved.adjusted && <AdjustedBadge />}
        <p className="text-sm text-muted-foreground">
          {rank === null ? "Not ranked" : `Ranked ${rank} of ${total}`} · House score{" "}
          <span data-testid="house-score" className="font-medium text-foreground tabular-nums">
            {result.houseScore === null ? "needs data" : formatScore(result.houseScore)}
          </span>
        </p>
      </div>
    </header>
  );
}
