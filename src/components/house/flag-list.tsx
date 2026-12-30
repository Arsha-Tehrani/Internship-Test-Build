import { TriangleAlert } from "lucide-react";
import type { Flag } from "@/lib/deal";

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

export function facts({ propertyType, beds, baths, sqft, yearBuilt }: {
  propertyType: string; beds: number; baths: number; sqft: number; yearBuilt: number;
}): string[] {
  const count = (value: number, word: string) => `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${word}${value === 1 ? "" : "s"}`;
  return [count(beds, "bed"), count(baths, "bath"), `${sqft.toLocaleString("en-US")} sqft`, propertyType, `Built ${yearBuilt}`];
}
