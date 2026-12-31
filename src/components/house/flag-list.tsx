import { Clock, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HOUSE_FIELDS, type DataIssue, type Flag, type HouseKey, type Listing } from "@/lib/deal";

/** What looks odd, and what to check. */
export function FlagList({ flags }: { flags: Flag[] }) {
  return (
    <ul className="space-y-2">
      {flags.map((flag) => (
        <li key={flag.id} className="flex gap-2">
          <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0 text-check" />
          <p>
            <strong className="block font-medium text-check">{flag.title}</strong>
            <span className="block text-sm">{flag.detail}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

/** What is missing or can't be right, with a way to enter each value that she can fix herself. */
export function DataIssues({ issues, onEdit }: { issues: DataIssue[]; onEdit?(key: HouseKey): void }) {
  if (issues.length === 0) return null;
  const keys = [...new Set(issues.flatMap((issue) => issue.keys))];
  return (
    <section aria-label="Verify data" className="rounded-xl border border-check bg-check-soft p-4">
      <h2 className="font-semibold">Verify data</h2>
      <p className="mb-2 text-sm">Not ranked and can&apos;t qualify until this is fixed.</p>
      <ul className="space-y-2">
        {issues.map(({ title, detail }) => (
          <li key={title} className="flex gap-2">
            <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0 text-check" />
            <p>
              <strong className="block font-medium text-check">{title}</strong>
              <span className="block text-sm">{detail}</span>
            </p>
          </li>
        ))}
      </ul>
      {onEdit && keys.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {keys.map((key) => (
            <Button key={key} variant="outline" className="min-h-11 bg-card" onClick={() => onEdit(key)}>
              Enter {HOUSE_FIELDS[key].label.toLowerCase()}
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}

/** The listings carry only the word "Pending". This says what it usually means, and that the reason isn't known. */
export function PendingNotice({ listing }: { listing: Pick<Listing, "status" | "source"> }) {
  if (listing.status !== "Pending") return null;
  return (
    <section aria-label="Pending sale" className="flex gap-2 rounded-xl border bg-muted p-4 text-sm">
      <Clock aria-hidden className="mt-1 size-4 shrink-0 text-changed" />
      <div className="space-y-1">
        <h2 className="text-base font-semibold">Pending: likely under contract</h2>
        <p>Pending usually means the seller has accepted an offer, but the sale hasn&apos;t closed. You may not be able to buy this house.</p>
        <p>The listing doesn&apos;t give the reason or a closing date. Confirm with the source: {listing.source}.</p>
        <p className="text-muted-foreground">Not ranked or counted as available. The figures here only matter if the sale falls through.</p>
      </div>
    </section>
  );
}

/** The same in one line, for lists. */
export function PendingLine() {
  return <span className="text-sm text-muted-foreground">Likely under contract. The listing gives no reason.</span>;
}

export function facts({ propertyType, beds, baths, sqft, yearBuilt }: {
  propertyType: string; beds: number; baths: number; sqft: number; yearBuilt: number;
}): string[] {
  const count = (value: number, word: string) => `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${word}${value === 1 ? "" : "s"}`;
  return [count(beds, "bed"), count(baths, "bath"), `${sqft.toLocaleString("en-US")} sqft`, propertyType, `Built ${yearBuilt}`];
}
