import Link from "next/link";
import { AdjustedBadge, LabelBadge, PendingBadge, VerifyBadge } from "@/components/app/badges";
import { HouseScore, TargetBar } from "@/components/app/score";
import { ShortlistButton } from "@/components/app/shortlist-button";
import { formatMoney, formatMoneyShort, formatNumber, formatScore, type RankedDeal } from "@/lib/deal";
import { cn } from "@/lib/utils";

const count = (value: number, word: string) => `${formatNumber(value)} ${word}${value === 1 ? "" : "s"}`;

/** One way to make money on the house: dollars, score, and the bar with the target mark. */
function Side({ name, per = "", side, stronger }: {
  name: string;
  /** Said after the dollars, e.g. "/yr". */
  per?: string;
  side: { profit: number; score: number | null } | null;
  stronger: boolean;
}) {
  if (side === null || side.score === null) {
    return (
      <p className="px-3 py-1.5">
        {name} <span className="text-muted-foreground">Needs data</span>
      </p>
    );
  }
  const loss = side.profit < 0;
  return (
    <div className={cn("rounded-lg border-2 px-2.5 py-1", stronger ? "border-primary" : "border-transparent")}>
      <p className="flex items-baseline justify-between gap-2 text-lg leading-tight tabular-nums">
        <span>
          <span className="text-base">{name}</span>{" "}
          <span className={cn("font-semibold", loss && "text-destructive")}>
            {formatMoneyShort(side.profit)}
            {per}
            {loss && " loss"}
          </span>
          <span className="sr-only">,</span>
        </span>{" "}
        <span className="font-semibold">{formatScore(side.score)}</span>
      </p>
      <TargetBar name={name} score={side.score} className="my-1.5" />
      {stronger && <p className="text-xs font-semibold text-primary">Stronger option</p>}
    </div>
  );
}

/** `top` is the tall card for a pinned house. Without it, the card becomes one row on a wide screen. */
export function DealCard({ deal, top = false }: { deal: RankedDeal; top?: boolean }) {
  const { listing, resolved, result, flags, rank } = deal;
  const { price } = resolved.inputs;
  const facts = [
    count(listing.beds, "bed"),
    count(listing.baths, "bath"),
    `${formatNumber(listing.sqft)} sqft`,
    `${count(listing.daysListed, "day")} listed`,
  ];

  return (
    <article
      className={cn(
        "relative grid h-full grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 gap-y-2.5 rounded-xl border bg-card p-4 text-card-foreground hover:border-primary has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring",
        top
          ? "grid-rows-[auto_1fr_auto]"
          : "lg:grid-cols-[5.5rem_25rem_minmax(0,1fr)_auto] lg:grid-rows-[auto_1fr] lg:gap-x-5 lg:gap-y-2",
      )}
    >
      <div className={cn(!top && "lg:row-span-2")}>
        <p className="mb-1 text-sm font-medium text-muted-foreground">{rank === null ? "Not ranked" : `Rank ${rank}`}</p>
        <HouseScore score={result.houseScore} size={top ? "lg" : "md"} className="whitespace-nowrap" />
      </div>

      <div className={cn("col-span-2 space-y-1", !top && "lg:col-span-1 lg:row-span-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-2 lg:space-y-0")}>
        <Side name="Flip" side={result.flip} stronger={result.stronger === "flip"} />
        <Side name="Rental" per="/yr" side={result.rental} stronger={result.stronger === "rental"} />
      </div>

      <div className={cn("col-span-3 min-w-0", !top && "lg:col-span-1")}>
        <h3 className="font-semibold">
          {/* The link covers the whole card. The shortlist button sits above it. */}
          <Link href={`/house/${listing.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
            {listing.address}
          </Link>
        </h3>
        <p className="text-sm">
          {listing.city}, {listing.state} · {price === null ? "Price needs data" : formatMoney(price)} · {listing.propertyType}
        </p>
        <p className="text-sm text-muted-foreground">
          {facts.map((fact, i) => (
            <span key={fact}>
              {i > 0 && " · "}
              <span className="whitespace-nowrap">{fact}</span>
            </span>
          ))}
        </p>
      </div>

      <div className={cn("col-span-2 flex flex-wrap items-center gap-1.5 self-center", !top && "lg:col-span-1 lg:col-start-3 lg:self-start")}>
        <LabelBadge label={result.label} />
        {listing.status === "Pending" && <PendingBadge />}
        <VerifyBadge flags={flags} />
        {resolved.adjusted && <AdjustedBadge />}
      </div>

      <ShortlistButton
        listing={listing}
        className={cn("relative self-end px-3", !top && "lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:self-center")}
      />
    </article>
  );
}
