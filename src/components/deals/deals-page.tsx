"use client";

import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDeals } from "@/components/app/deals-provider";
import { Message, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { TOP_COUNT, type RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { DealCard } from "./deal-card";
import { FilterBar } from "./filter-bar";
import { countFilters, filterOptions, groupDeals, readFilters, writeFilters, type DealGroups, type Filters } from "./filter-deals";

/**
 * The filters live in the address, so the back button brings them back.
 * This copy covers a plain link back to "/". It is gone after a refresh.
 */
let lastQuery = "";

/** Next.js picks this up and re-renders. No server call, no extra step for the back button. */
const showQuery = (query: string) => window.history.replaceState(null, "", query ? `/?${query}` : "/");

function useFilters() {
  const query = useSearchParams().toString();
  const filters = useMemo(() => readFilters(new URLSearchParams(query)), [query]);
  const arrived = useRef(false);
  /** What the filters should be. The address can lag behind for a moment. */
  const latest = useRef(query);
  /** Queries we put in the address that Next.js has not shown us yet. */
  const written = useRef<string[]>([]);

  const show = useCallback((next: string) => {
    if (next === latest.current) return;
    latest.current = lastQuery = next;
    written.current.push(next);
    showQuery(next);
  }, []);

  useEffect(() => {
    const ours = written.current.lastIndexOf(query);
    written.current.splice(0, ours + 1);
    if (!arrived.current && query === "" && lastQuery !== "") show(lastQuery);
    // Not ours, so it came from a link or the back button.
    else if (ours === -1) latest.current = lastQuery = query;
    arrived.current = true;
  }, [query, show]);

  return {
    filters,
    change(next: Partial<Filters>) {
      // Not from the address, or two quick changes would undo each other.
      show(writeFilters({ ...readFilters(new URLSearchParams(latest.current)), ...next }));
    },
    clear() {
      show("");
      // The button that was pressed is about to disappear, so give keyboard focus a place to go.
      document.getElementById("main")?.focus({ preventScroll: true });
    },
  };
}

const houses = (n: number) => `${n} house${n === 1 ? "" : "s"}`;

function DealList({ deals }: { deals: RankedDeal[] }) {
  return (
    <ol className="space-y-3">
      {deals.map((deal) => (
        <li key={deal.listing.id}>
          <DealCard deal={deal} />
        </li>
      ))}
    </ol>
  );
}

function TopPicks({ groups, filtered }: { groups: DealGroups; filtered: boolean }) {
  const { top, availableMeets, skipsPending } = groups;
  if (top.length === 0) {
    return (
      <p className="rounded-xl border bg-card p-4">
        <strong className="font-semibold">No top picks{filtered && " for these filters"}.</strong>{" "}
        {groups.meets.length + groups.below.length > 0
          ? "Every house we can score here is pending."
          : "These houses are missing values we need to score them."}
      </p>
    );
  }

  const title = filtered
    ? top.length === 1 ? "The best match for your filters" : `The best ${top.length} that match your filters`
    : top.length === 1 ? "Look at this one first" : `Look at these ${top.length} first`;
  const notes = [
    filtered && top.length < TOP_COUNT && `Only ${top.length} available ${top.length === 1 ? "house matches" : "houses match"}.`,
    filtered && "Rank numbers are from the full list.",
    skipsPending && "Pending houses can't be top picks, so their rank numbers are skipped here.",
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      {!availableMeets && (
        <p className="rounded-xl border-2 border-foreground bg-card p-4">
          <strong className="font-semibold">
            No available house {filtered ? "that matches your filters " : ""}meets your targets right now.
          </strong>{" "}
          {top.length === 1 ? "This is the closest one." : "These are the closest ones."}
        </p>
      )}
      <section aria-labelledby="top-picks" className="-mx-4 bg-primary px-4 pt-3 pb-4 text-primary-foreground sm:mx-0 sm:rounded-2xl">
        <h2 id="top-picks" className="text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {notes.length > 0 && <p className="mt-0.5 text-sm">{notes.join(" ")}</p>}
        <ol className="mt-3 grid gap-3 lg:grid-cols-3">
          {top.map((deal) => (
            <li key={deal.listing.id}>
              <DealCard deal={deal} top />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Everything that isn't pinned, split by the target line. */
function RestOfList({ groups }: { groups: DealGroups }) {
  const { top, meets, below, unscored } = groups;
  const scored = meets.length + below.length;
  const pinnedMeets = top.some((deal) => deal.result.meetsATarget);
  const highScoreBelow = below.some((deal) => (deal.result.houseScore ?? 0) >= 49.5);

  return (
    <>
      {scored > 0 && (
        <>
          <section aria-labelledby="meets" className="space-y-3">
            <h2 id="meets" className="text-lg font-semibold">
              Meets at least one of your targets
            </h2>
            {meets.length > 0 ? (
              <DealList deals={meets} />
            ) : (
              <p className="text-muted-foreground">{pinnedMeets ? "No others. The ones that do are at the top." : "None of these houses do."}</p>
            )}
          </section>

          <section aria-labelledby="below" className="space-y-3">
            {/* The same dark mark as on the bars, laid flat: this is the target. */}
            <div className="border-t-2 border-foreground pt-4">
              <h2 id="below" className="text-lg font-semibold">
                Below the line: no target met
              </h2>
              {highScoreBelow && (
                <p className="max-w-prose text-sm text-muted-foreground">
                  A house score of 50 or more can still land here. Flip or rental has to reach 50 on its own.
                </p>
              )}
            </div>
            {below.length > 0 ? <DealList deals={below} /> : <p className="text-muted-foreground">None. Every other house here meets a target.</p>}
          </section>
        </>
      )}

      {unscored.length > 0 && (
        <section aria-labelledby="unscored" className="space-y-3">
          <div>
            <h2 id="unscored" className="text-lg font-semibold">
              Needs data
            </h2>
            <p className="text-sm text-muted-foreground">We can&apos;t score these yet. Open one to fill in what is missing.</p>
          </div>
          <DealList deals={unscored} />
        </section>
      )}
    </>
  );
}

export function DealsPage() {
  const { deals } = useDeals();
  const { filters, change, clear } = useFilters();
  const [open, setOpen] = useState(false);

  const groups = useMemo(() => groupDeals(deals, filters), [deals, filters]);
  const options = useMemo(() => filterOptions(deals, filters), [deals, filters]);
  const active = countFilters(filters);
  const filtered = active > 0;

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
      <div className="relative">
        <PageHeader title="Deals">
          <p className="pt-2 text-sm text-pretty md:pt-0">
            A flip or rental score of 50 meets your target, the dark mark on each bar. The house score combines the two.
          </p>
        </PageHeader>
        <Button
          variant="outline"
          className="absolute -top-1.5 right-0 bg-card md:hidden"
          aria-expanded={open}
          aria-controls="filters"
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal aria-hidden />
          Filters{filtered && ` (${active})`}
        </Button>
      </div>

      <div className="space-y-6">
        <div className={cn(!open && !filtered && "hidden md:block")}>
          <FilterBar id="filters" filters={filters} options={options} onChange={change} className={open ? "grid" : "hidden md:grid"} />
          <div className={cn("flex items-center justify-between gap-3", filtered && "mt-1 min-h-11")}>
            <p role="status">{filtered && `Showing ${groups.total} of ${houses(deals.length)}`}</p>
            {filtered && groups.total > 0 && (
              <Button variant="link" className="px-2" onClick={clear}>
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {groups.total === 0 ? (
          <Message title="No houses match your filters" action={<Button onClick={clear}>Clear filters</Button>}>
            {filters.minPrice !== null || filters.maxPrice !== null ? "Try a wider price range, or clear" : "Clear"} the filters to see all{" "}
            {houses(deals.length)}.
          </Message>
        ) : (
          <>
            <TopPicks groups={groups} filtered={filtered} />
            <RestOfList groups={groups} />
          </>
        )}
      </div>
    </>
  );
}
