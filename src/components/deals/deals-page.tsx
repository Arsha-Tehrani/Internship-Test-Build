"use client";

import { SlidersHorizontal } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { CompareBar } from "@/components/app/compare-bar";
import { useDeals } from "@/components/app/deals-provider";
import { Segmented } from "@/components/app/segmented";
import { Message, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { formatMoney, formatScore, MEETS_TARGET, TOP_COUNT, type RankedDeal, type View } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { DealRow, RowHeadings } from "./deal-row";
import { FeaturedCard } from "./featured-card";
import { FilterBar } from "./filter-bar";
import { countFilters, filterOptions, groupDeals, type DealGroups, type ListState, type Sort } from "./filter-deals";
import { HousePreview } from "./house-preview";
import { useListState } from "./use-list-state";

const houses = (n: number) => `${n} house${n === 1 ? "" : "s"}`;
const STRATEGIES = [{ value: "both", text: "Both" }, { value: "flip", text: "Flip" }, { value: "rental", text: "Rental" }] as const;
const KIND: Record<View["strategy"], string> = { both: "", flip: " as a flip", rental: " as a rental" };

const PENDING_SKIPPED = "Pending houses can't be top picks, so their rank numbers are skipped here.";

interface ListProps {
  groups: DealGroups;
  state: ListState;
  filtered: boolean;
  onPreview(id: string): void;
}

/** The answer first: is anything worth a look, and how much of it needs checking. */
function Overview({ groups, strategy }: { groups: DealGroups; strategy: View["strategy"] }) {
  const { qualified, toVerify } = groups.counts;
  return (
    <p data-testid="overview" className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">
        <span className={cn("text-lg tabular-nums", qualified > 0 && "text-good")}>{qualified}</span> {qualified === 1 ? "qualifies" : "qualify"}
        {KIND[strategy]}
      </span>{" "}
      · <span className="whitespace-nowrap">{toVerify} to verify</span> · <span className="whitespace-nowrap">{groups.total} analyzed</span>
    </p>
  );
}

function Cards({ deals, state, onPreview }: { deals: RankedDeal[]; state: ListState; onPreview(id: string): void }) {
  return (
    <ol className="grid gap-2 lg:grid-cols-3 lg:gap-3">
      {deals.map((deal) => (
        <li key={deal.listing.id}>
          <FeaturedCard deal={deal} strategy={state.strategy} onPreview={onPreview} />
        </li>
      ))}
    </ol>
  );
}

function Featured({ groups, state, filtered, onPreview }: ListProps) {
  const { picks, closest, counts, skipsPending } = groups;
  if (picks.length + closest.length === 0) {
    return (
      <p className="rounded-xl border bg-card p-4">
        <strong className="font-semibold">No top picks{filtered && " for these filters"}.</strong>{" "}
        {groups.qualified.length + groups.below.length > 0
          ? "Every house we can score here is pending."
          : "These houses are missing values we need to score them."}
      </p>
    );
  }
  const count = picks.length;
  const title = filtered
    ? count === 1 ? "The best match for your filters" : `The best ${count} that match your filters`
    : count === 1 ? "Look at this one first" : `Look at these ${count} first`;
  const notes = [
    filtered && count + closest.length < TOP_COUNT &&
      `Only ${count + closest.length} available ${count + closest.length === 1 ? "house matches" : "houses match"}.`,
    skipsPending === "picks" && PENDING_SKIPPED,
  ].filter(Boolean);

  return (
    <>
      {count > 0 && (
        <section aria-labelledby="top-picks">
          <h2 id="top-picks" className="mb-1.5 font-semibold">
            {title}
          </h2>
          {notes.length > 0 && <p className="-mt-1 mb-2 text-sm text-muted-foreground">{notes.join(" ")}</p>}
          <Cards deals={picks} state={state} onPreview={onPreview} />
        </section>
      )}
      {closest.length > 0 && (
        <section aria-labelledby="closest">
          <div className="mb-2">
            <h2 id="closest" className="font-semibold">
              {count === 0 ? `No available house qualifies${KIND[state.strategy]}${filtered ? " with these filters" : ""}` : "Closest to qualifying"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {closest.length === 1 ? "This one is" : "These are"} below your minimum
              {count === 0 ? `, but ${closest.length === 1 ? "it comes" : "they come"} closest.` : "."}
              {counts.pendingQualified > 0 && count === 0 && ` ${houses(counts.pendingQualified)} would qualify but ${counts.pendingQualified === 1 ? "is" : "are"} pending.`}
              {count === 0 && notes.length > 0 && ` ${notes.join(" ")}`}
              {skipsPending === "closest" && ` ${PENDING_SKIPPED}`}
            </p>
          </div>
          <Cards deals={closest} state={state} onPreview={onPreview} />
        </section>
      )}
    </>
  );
}

function Rows({ id, title, note, deals, state, onPreview, onSort }: {
  id: string;
  title: string;
  note?: React.ReactNode;
  deals: RankedDeal[];
  state: ListState;
  onPreview(id: string): void;
  onSort(sort: Sort | null): void;
}) {
  if (deals.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <div className="mb-1.5">
        <h2 id={id} className="font-semibold">
          {title} <span className="font-normal text-muted-foreground">({deals.length})</span>
        </h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      <div className="-mx-4 border-y bg-card sm:mx-0 sm:overflow-clip sm:rounded-xl sm:border">
        <RowHeadings strategy={state.strategy} sort={state.sort} onSort={onSort} />
        <ol className="divide-y">
          {deals.map((deal) => (
            <li key={deal.listing.id}>
              <DealRow deal={deal} strategy={state.strategy} onPreview={onPreview} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Memoized, so opening a preview doesn't draw every house again. */
const Listings = memo(function Listings({ groups, state, filtered, onPreview, onSort }: ListProps & { onSort(sort: Sort | null): void }) {
  const shared = { state, onPreview, onSort };
  const { pendingQualified } = groups.counts;
  const highScoreBelow = state.strategy === "both" && [...groups.closest, ...groups.below].some((deal) => Number(formatScore(deal.score)) >= MEETS_TARGET);
  const featured = groups.picks.length + groups.closest.length > 0;
  return (
    <>
      <Featured groups={groups} state={state} filtered={filtered} onPreview={onPreview} />
      <Rows
        {...shared}
        id="qualified"
        title={featured ? "More that qualify" : "Qualified"}
        deals={groups.qualified}
        note={pendingQualified > 0 && `${pendingQualified} ${pendingQualified === 1 ? "is" : "are"} pending, so not counted at the top.`}
      />
      <Rows
        {...shared}
        id="below"
        title="Below minimum"
        deals={groups.below}
        note={highScoreBelow && "A score of 50 or more can still land here. Flip or rental has to reach its minimum on its own."}
      />
      <Rows {...shared} id="unscored" title="Needs data" deals={groups.unscored} note="We can't score these yet. Open one to fill in what is missing." />
    </>
  );
});

export function DealsPage() {
  const { deals, shortlist } = useDeals();
  const { state, preview, change, clear, openPreview, closePreview } = useListState();
  const [open, setOpen] = useState(false);

  const groups = useMemo(() => groupDeals(deals, state), [deals, state]);
  const options = useMemo(() => filterOptions(deals, state), [deals, state]);
  const onSort = useMemo(() => (sort: Sort | null) => change({ sort }), [change]);
  const active = countFilters(state);
  const filtered = active > 0;

  if (deals.length === 0) {
    return (
      <>
        <PageHeader title="Deals" />
        <Message title="No houses yet">New listings will show up here, best deal first.</Message>
      </>
    );
  }

  // Always both options, whatever the list shows. An address with an unknown house opens nothing.
  const previewed = preview === null ? null : (deals.find((deal) => deal.listing.id === preview) ?? null);

  return (
    <>
      <header className="mb-2.5 md:mb-4">
        <h1 className="sr-only">Deals</h1>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <Overview groups={groups} strategy={state.strategy} />
          <div className="flex w-full gap-2 sm:w-auto">
            <Segmented label="Strategy" value={state.strategy} options={STRATEGIES} onChange={(strategy) => change({ strategy })} className="flex-1 sm:w-64 sm:flex-none" />
            <Button
              variant="outline"
              className={cn("bg-card px-3 md:hidden", filtered && "border-primary text-primary")}
              aria-expanded={open}
              aria-controls="filters"
              onClick={() => setOpen(!open)}
            >
              <SlidersHorizontal aria-hidden />
              Filters{filtered && ` (${active})`}
            </Button>
          </div>
        </div>
      </header>

      <div className={cn("mb-4", !open && !filtered && "hidden md:block")}>
        <FilterBar id="filters" filters={state} options={options} onChange={change} className={open ? "grid" : "hidden md:grid"} />
        <div className={cn("flex items-center justify-between gap-3", filtered && "min-h-11")}>
          <p role="status" className="text-sm">
            {filtered && `Showing ${groups.total} of ${houses(deals.length)}`}
            {state.maxCash !== null && ` that need ${formatMoney(state.maxCash)} in cash or less`}
          </p>
          {filtered && groups.total > 0 && (
            <Button variant="link" className="-mr-2 px-2" onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {groups.total === 0 ? (
          <Message title="No houses match your filters" action={<Button onClick={clear}>Clear filters</Button>}>
            {emptyHint(state)} the filters to see all {houses(deals.length)}.
          </Message>
        ) : (
          <Listings groups={groups} state={state} filtered={filtered} onPreview={openPreview} onSort={onSort} />
        )}
      </div>

      <CompareBar ids={shortlist} />
      <HousePreview deal={previewed} onClose={closePreview} />
    </>
  );
}

function emptyHint({ maxCash, minPrice, maxPrice }: ListState): string {
  if (maxCash !== null) return "Nothing here fits that much cash. Try a higher amount, or clear";
  return minPrice !== null || maxPrice !== null ? "Try a wider price range, or clear" : "Clear";
}
