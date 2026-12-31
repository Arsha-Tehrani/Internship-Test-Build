"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { CompareBar } from "@/components/app/compare-bar";
import { useDeals } from "@/components/app/deals-provider";
import { Segmented } from "@/components/app/segmented";
import { Message, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { formatMoney, type RankedDeal, type View } from "@/lib/deal";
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

interface ListProps {
  groups: DealGroups;
  state: ListState;
  filtered: boolean;
  onPreview(id: string): void;
}

/** The answer first: is anything worth a look, and how much of it needs checking. */
function Overview({ groups, strategy }: { groups: DealGroups; strategy: View["strategy"] }) {
  const { available, qualified, toVerify } = groups.counts;
  return (
    <div data-testid="overview" aria-live="polite">
      <p className="text-lg font-semibold tracking-tight tabular-nums sm:text-xl">
        <span className={cn(qualified > 0 && "text-good")}>{qualified} of {available}</span> available {available === 1 ? "property qualifies" : "properties qualify"}{KIND[strategy]}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {groups.total} total · {groups.pending.length} pending{groups.pending.length > 0 && " (likely under contract)"} · {toVerify} to verify · {groups.unscored.length} with data issues
      </p>
    </div>
  );
}

function Cards({ deals, state, onPreview }: { deals: RankedDeal[]; state: ListState; onPreview(id: string): void }) {
  return (
    <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {deals.map((deal) => (
        <li className="min-w-0" key={deal.listing.id}>
          <FeaturedCard deal={deal} strategy={state.strategy} onPreview={onPreview} />
        </li>
      ))}
    </ol>
  );
}

function Featured({ groups, state, filtered, onPreview }: ListProps) {
  const { picks, closest } = groups;
  if (!picks.length && !closest.length) {
    return (
      <p className="rounded-xl border bg-card p-4">
        <strong>No available property qualifies.</strong>{" "}
        {groups.unscored.length ? "Fix the data issues below to rank available listings." : "All matching listings are pending."}
      </p>
    );
  }
  const count = picks.length;
  const title = filtered ? "Top qualifying matches" : "Top qualifying properties";

  return (
    <>
      {count > 0 && (
        <section aria-labelledby="top-picks">
          <h2 id="top-picks" className="mb-1.5 font-semibold">
            {title} ({count})
          </h2>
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
  const heading = <h2 id={id} className="font-semibold">{title} <span className="text-muted-foreground">({deals.length})</span></h2>;
  const content = (
    <>
      <div className="mb-1.5">
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      <div className="-mx-4 border-y bg-card sm:mx-0 sm:overflow-clip sm:rounded-xl sm:border">
        <RowHeadings strategy={state.strategy} sort={state.sort} onSort={onSort} />
        <ol className="divide-y">
          {deals.map((deal) => (
            <li className="min-w-0" key={deal.listing.id}>
              <DealRow deal={deal} strategy={state.strategy} onPreview={onPreview} />
            </li>
          ))}
        </ol>
      </div>
    </>
  );
  if (id === "below") {
    return (
      <details className="group rounded-xl border bg-card px-4 open:pb-4">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2">
          {heading}
          <span className="flex items-center gap-1 text-sm font-medium text-primary">
            <span className="group-open:hidden">Show</span><span className="hidden group-open:inline">Hide</span>
            <ChevronDown aria-hidden className="size-4 motion-safe:transition-transform group-open:rotate-180" />
          </span>
        </summary>
        <div>{content}</div>
      </details>
    );
  }
  return <section aria-labelledby={id}>{heading}{content}</section>;
}

/** Memoized, so opening a preview doesn't draw every house again. */
const Listings = memo(function Listings({ groups, state, filtered, onPreview, onSort }: ListProps & { onSort(sort: Sort | null): void }) {
  const shared = { state, onPreview, onSort };
  return (
    <>
      <Featured groups={groups} state={state} filtered={filtered} onPreview={onPreview} />
      <Rows
        {...shared}
        id="qualified"
        title="More qualifying properties"
        deals={groups.qualified}
      />
      <Rows
        {...shared}
        id="unscored"
        title="Verify data"
        deals={groups.unscored}
        note="Something is missing or can't be right, so these aren't ranked and can't be top picks. Open one to fix it."
      />
      <Rows
        {...shared}
        id="below"
        title="Below minimum"
        deals={groups.below}
        note="These returns fall short of your minimums in the selected view."
      />
      <Rows {...shared} id="pending" title="Pending" deals={groups.pending} 
        note="Pending usually means the seller has accepted an offer, but the sale hasn't closed. So these aren't ranked or counted as available. The listings don't say why each one is pending."
      />
    </>
  );
});

export function DealsPage() {
  const { deals, shortlist } = useDeals();
  const { state, preview, change, clear, openPreview, closePreview } = useListState();
  const [open, setOpen] = useState(false);
  // A soft change when the list becomes another one. The list itself stays, so what she opened stays open.
  const list = useRef<HTMLDivElement>(null);
  const shownStrategy = useRef(state.strategy);
  useEffect(() => {
    if (shownStrategy.current === state.strategy) return;
    shownStrategy.current = state.strategy;
    if (window.matchMedia("(prefers-reduced-motion: no-preference)").matches) list.current?.animate({ opacity: [0.2, 1] }, 220);
  }, [state.strategy]);

  const groups = useMemo(() => groupDeals(deals, state), [deals, state]);
  const options = useMemo(() => filterOptions(deals, state), [deals, state]);
  const onSort = useMemo(() => (sort: Sort | null) => change({ sort }), [change]);
  const active = countFilters(state);
  const filtered = active > 0;

  // Always both options, whatever the list shows. An address with an unknown house opens nothing.
  const previewed = useMemo(() => {
    const match = deals.find((deal) => deal.listing.id === preview);
    return match ?? null;
  }, [deals, preview]);

  if (deals.length === 0) {
    return (
      <>
        <PageHeader title="Deals" />
        <Message title="No houses yet">New listings will show up here, best deal first.</Message>
      </>
    );
  }

  return (
    <>
      <header className="mb-2.5 md:mb-4">
        <h1 className="sr-only">Deals</h1>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div>
            {filtered && <p className="text-sm font-medium text-primary">Filtered results</p>}
            <Overview groups={groups} strategy={state.strategy} />
          </div>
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
        <FilterBar id="filters" filters={state} options={options} onChange={change} className={open ? "grid motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200" : "hidden md:grid"} />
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

      <p className="mb-2 sm:mb-4 border-l-2 border-primary pl-3 text-sm text-muted-foreground">
        <strong className="font-medium text-foreground">How ranking works</strong> · Properties meeting {state.strategy === "both" ? "either minimum" : "your minimum"} come first.
        {" "}Normal scores count for 80%, downside scores for 20%.
        {state.strategy === "both" && " Both rewards a strong backup."}
        {filtered && " Ranks reflect all available listings before location, price, bedroom and type filters."}
      </p>
      <div ref={list} className="space-y-6">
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
