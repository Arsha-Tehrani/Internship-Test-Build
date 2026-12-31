"use client";

import { ArrowLeft, PencilLine } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { readState } from "@/components/deals/filter-deals";
import { useLayoutEffect, useRef, useState } from "react";
import { AdjustedBadge, LabelBadge, PendingBadge } from "@/components/app/badges";
import { useDeals } from "@/components/app/deals-provider";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { Message } from "@/components/app/states";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  FLIP_INPUTS, formatMoney, formatPercent, formatScore, HOUSE_FIELDS, HOUSE_ESTIMATE_KEYS,
  preferenceText, recommend, RENTAL_INPUTS, type HouseKey, type RankedDeal, type Side,
} from "@/lib/deal";
import { useLinger } from "@/lib/use-linger";
import { cn } from "@/lib/utils";
import { Analysis } from "./analysis";
import { previewDraft, resetDraft, updateDraft, type Draft } from "./draft";
import { Estimates, HouseField } from "./estimates";
import { DataIssues, facts, FlagList, PendingNotice } from "./flag-list";
import { OfferSection } from "./offer-section";
import { CashSummary, SideComparison } from "./side-comparison";
import { SummaryStrip } from "./summary-strip";
import { useLeaveGuard } from "./use-leave-guard";

const tabs = ["Overview", "Analysis", "Assumptions"] as const;
type Tab = typeof tabs[number];
/** The animation starts over whenever a panel stops being hidden. */
const PANEL = "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200";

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
  return <Property key={id} applied={deal} />;
}

function Property({ applied }: { applied: RankedDeal }) {
  const { deals, settings, applyHouse } = useDeals();
  const [tab, setTab] = useState<Tab>("Overview");
  const { maxCash } = readState(useSearchParams());
  const [draft, setDraft] = useState<Draft>({});
  const [invalid, setInvalid] = useState<HouseKey[]>([]);
  const [revision, setRevision] = useState(0);
  const previousDraft = useRef<Draft>({});
  const [editing, setEditing] = useState<HouseKey | null>(null);
  const { deal, changes, valid } = previewDraft(applied, deals, settings, draft, maxCash);
  const [side, setSide] = useState<Side>(deal.side ?? "flip");
  const dirty = !!(invalid.length || Object.keys(draft).length);
  const canApply = valid && !invalid.length;
  const guard = useLeaveGuard(dirty);
  // Both boxes stay a moment after closing, to fade out.
  const shownEditor = useLinger(editing);
  const shownPrompt = useLinger(guard.confirming || null);
  const { origin } = guard;
  const { listing, result, rank } = deal;
  const toolbar = useRef<HTMLDivElement>(null);

  function replaceDraft(next: Draft) {
    setDraft(next);
    setInvalid([]);
    setRevision((n) => n + 1);
  }
  function finish(apply: boolean) {
    if (apply && !canApply) return;
    if (apply) applyHouse(listing.id, changes);
    replaceDraft({});
    setEditing(null);
    if (guard.confirming) guard.proceed();
    else document.getElementById("tab-" + tab)?.focus({ preventScroll: true });
  }
  function onTouch(key: HouseKey) {
    const flip = (FLIP_INPUTS as readonly HouseKey[]).includes(key);
    const rental = (RENTAL_INPUTS as readonly HouseKey[]).includes(key);
    if (flip !== rental) setSide(flip ? "flip" : "rental");
  }
  function edit(key: HouseKey) {
    onTouch(key);
    previousDraft.current = draft;
    // Wrong text left in the Assumptions box goes away too, so it never sits next to a valid result.
    if (invalid.includes(key)) {
      onInvalid(key, false);
      setRevision((n) => n + 1);
    }
    setEditing(key);
  }
  function onInvalid(key: HouseKey, problem: boolean) {
    setInvalid((keys) => keys.includes(key) === problem ? keys : problem ? [...keys, key] : keys.filter((k) => k !== key));
  }
  function closeEditor() {
    if (editing && invalid.includes(editing)) {
      setDraft(previousDraft.current);
      onInvalid(editing, false);
    }
    setEditing(null);
  }
  const fields = {
    revision, applied, deal, draft, onTouch, onInvalid,
    onChange: (key: HouseKey, value: number | null) => setDraft((current) => updateDraft(applied, current, key, value)),
  };
  function select(next: Tab) {
    if (next === tab) return;
    setTab(next);
    if (toolbar.current && toolbar.current.getBoundingClientRect().top <= 60) window.scrollTo(0, 0);
  }
  const strip = maxCash !== null ? <CashSummary deal={deal} maxCash={maxCash} /> : <SummaryStrip deal={deal} side={side} onSide={setSide} />;
  const actions = (
    <div className="flex gap-2 max-sm:w-full [&_button]:flex-1">
      <Button size="sm" variant="outline" onClick={() => finish(false)}>Discard changes</Button>
      <Button size="sm" disabled={!canApply} onClick={() => finish(true)}>Apply changes</Button>
    </div>
  );

  return (
    <div className="pb-24 [&_a]:scroll-mt-24 [&_button]:scroll-mt-24 [&_summary]:scroll-mt-24 [&_button]:focus-visible:ring-3 [&_button]:focus-visible:ring-ring">
      <Link href={origin.href} data-return={origin.back ? "back" : undefined}
        onNavigate={(event) => { if (origin.back) { event.preventDefault(); guard.back(); } }}
        className="-mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 text-sm font-medium text-primary hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> {origin.label}
      </Link>
      <header className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl leading-7 font-semibold tracking-tight sm:text-2xl">{listing.address}</h1>
          <p className="text-sm text-muted-foreground">{listing.city}, {listing.state} {listing.zip}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {listing.status === "Pending" ? <PendingBadge /> : <span>{listing.status}</span>}
            {maxCash !== null && <span>Cash limit {formatMoney(maxCash)}</span>}
            {deal.dataIssues.length > 0 || deal.overCash.length === 0 ? <LabelBadge label={result.label} /> :
              deal.side ? <LabelBadge label={deal.qualified ? deal.side : "neither"} /> :
              <span>{preferenceText(recommend(deal).label)}</span>}
            {deal.resolved.adjusted && <AdjustedBadge />}
            <span className="text-muted-foreground">{dirty && "Preview · "}{rank === null ? "Not ranked" : "Rank #" + rank} · House score{" "}
              <span data-testid="house-score" className="font-medium text-foreground tabular-nums">{formatScore(deal.score)}</span>
            </span>
          </div>
        </div>
        <ShortlistButton listing={listing} />
      </header>
      <div ref={toolbar} className="sticky top-(--header) z-[6] -mx-4 mb-3 border-y bg-card px-4 sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex items-center justify-between gap-4">
          <div role="tablist" aria-label="Property details" className="relative flex w-full sm:w-auto">
            <span aria-hidden className="absolute bottom-0 left-0 h-0.5 w-1/3 bg-primary motion-safe:transition-transform motion-safe:duration-200"
              style={{ transform: `translateX(${tabs.indexOf(tab) * 100}%)` }} />
            {tabs.map((name, index) => (
              <button type="button" role="tab" id={"tab-" + name} key={name} aria-selected={tab === name}
                aria-controls={"panel-" + name} tabIndex={tab === name ? 0 : -1}
                onClick={() => select(name)}
                onKeyDown={(event) => {
                  const next = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 }[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  select(tabs[next]);
                  document.getElementById("tab-" + tabs[next])?.focus({ preventScroll: true });
                }}
                className="h-11 flex-1 basis-0 cursor-pointer px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary aria-selected:text-primary sm:w-32 sm:flex-none">
                {name}
              </button>
            ))}
          </div>
          <span className="hidden truncate text-sm font-medium text-muted-foreground sm:block">{listing.address}</span>
        </div>
        {tab === "Assumptions" && strip}
      </div>
      <div id="panel-Overview" role="tabpanel" aria-labelledby="tab-Overview" className={PANEL} hidden={tab !== "Overview"}>
        {tab === "Overview" && <Overview deal={deal} edit={edit} />}
      </div>
      <div id="panel-Analysis" role="tabpanel" aria-labelledby="tab-Analysis" className={PANEL} hidden={tab !== "Analysis"}>
        {tab === "Analysis" && <Analysis deal={deal} onEdit={edit} />}
      </div>
      <div id="panel-Assumptions" role="tabpanel" aria-labelledby="tab-Assumptions" className={PANEL} hidden={tab !== "Assumptions"}>
        {(tab === "Assumptions" || invalid.some((key) => key !== shownEditor)) &&
          <Estimates editing={shownEditor} {...fields} reset={() => replaceDraft(resetDraft(applied))} invalid={!!invalid.length} />}
      </div>
      {dirty && !guard.confirming && !editing && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-[8] border-t bg-card shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-200 md:bottom-0">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-1 px-4 py-2">
            <span role="status" className={cn("text-sm font-medium", !canApply && "text-destructive")}>
              {canApply ? "Unsaved changes · Preview only" : "Check the highlighted fields in Assumptions"}
            </span>
            {actions}
          </div>
        </div>
      )}
      {shownEditor && (
        <Modal title="Edit assumption" open={editing !== null} close={closeEditor}>
          {strip}
          <HouseField {...fields} houseKey={shownEditor} />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">Preview only. Apply changes to save.</span>
            <Button onClick={closeEditor}>{invalid.includes(shownEditor) ? "Cancel" : "Done"}</Button>
          </div>
        </Modal>
      )}
      {shownPrompt && (
        <Modal title="Unsaved changes" open={guard.confirming} close={guard.stay}>
          <p className="my-4 text-sm">{canApply ? "Apply these changes to " + listing.address + " before leaving?" : "Correct the invalid fields in Assumptions before applying."}</p>
          {actions}
          <Button className="mt-2 w-full" variant="ghost" onClick={guard.stay}>Continue editing</Button>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, open, close, children }: { title: string; open: boolean; close(): void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const dialog = ref.current!;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector("h2")?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, [open]);
  return (
    <dialog ref={ref} inert={!open} aria-hidden={!open || undefined} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overscroll-contain rounded-xl bg-card p-4 text-foreground shadow-xl backdrop:bg-overlay/40">
      <h2 tabIndex={-1} id="dialog-title" className="mb-2 font-semibold outline-none">{title}</h2>
      {children}
    </dialog>
  );
}

function Overview({ deal, edit }: { deal: RankedDeal; edit(key: HouseKey): void }) {
  const { listing, resolved: { inputs }, flags } = deal;
  const recommendation = recommend(deal);
  const asking = listing.listPrice;
  const delta = asking !== null && inputs.price !== null ? inputs.price - asking : null;
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[1.45fr_1fr]">
      <div className="space-y-3">
        <PendingNotice listing={listing} />
        <DataIssues issues={deal.dataIssues} onEdit={edit} />
        <section className="rounded-xl border bg-card p-4 sm:p-5">
          <p className="text-sm text-muted-foreground">{[...facts(listing), listing.daysListed + (listing.daysListed === 1 ? " day listed" : " days listed")].join(" · ")}</p>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 sm:gap-x-8">
            <div><p className="text-sm text-muted-foreground">Asking price</p><p className="text-xl font-semibold">{formatMoney(asking)}</p></div>
            <button type="button" aria-label="Edit assumed purchase price" onClick={() => edit("price")} className="group min-h-11 cursor-pointer rounded text-left">
              <span className="flex items-center gap-1 text-sm text-primary group-hover:underline">Assumed purchase price <PencilLine aria-hidden className="size-4" /></span>
              <span className="text-xl font-semibold">{formatMoney(inputs.price)}</span>
            </button>
          </div>
          {delta !== null && delta !== 0 && <p className="mt-1 text-sm font-medium text-changed">
            {formatMoney(Math.abs(delta))}{asking ? " (" + formatPercent(Math.abs(delta) / asking) + ")" : ""} {delta > 0 ? "above" : "below"} asking
          </p>}
          <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-2">
            {HOUSE_ESTIMATE_KEYS.filter((key) => key !== "price").map((key) => (
              <button type="button" key={key} aria-label={"Edit " + HOUSE_FIELDS[key].label} onClick={() => edit(key)}
                className="block min-h-11 min-w-0 cursor-pointer rounded-lg py-1 text-left text-sm hover:bg-muted [overflow-wrap:anywhere]">
                <span className="flex items-center gap-1 text-primary">{HOUSE_FIELDS[key].label}<PencilLine aria-hidden className="hidden size-3.5 sm:block" /></span>
                <span className="font-semibold">{formatMoney(inputs[key])}{key === "monthlyRent" && " / mo"}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-medium text-muted-foreground">Recommended strategy</h2>
          <p className="mt-0.5 text-xl font-semibold">{preferenceText(recommendation.label)}</p>
          <p className="mt-1 max-w-prose text-sm">{recommendation.reason}</p>
          <SideComparison deal={deal} className="mt-4" />
          <p className="mt-4 text-xs text-muted-foreground">All cash, before income tax.</p>
        </section>
      </div>
      <div className="space-y-3">
        {flags.length > 0 && <section aria-label="Verify first" className="rounded-xl bg-check-soft p-4">
          <h2 className="mb-2 font-semibold">Verify first</h2>
          <FlagList flags={flags} />
          <Link href="/settings#warnings" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Review warning levels</Link>
        </section>}
        <OfferSection deal={deal} />
      </div>
    </div>
  );
}
