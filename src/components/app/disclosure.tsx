import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A row that opens to show more. The browser's own <details>, so it works before the scripts arrive,
 * and searching the page finds what is inside.
 */
export function Disclosure({ title, summary, open, id, children, className }: {
  title: string;
  /** What is inside, in a few words or numbers. */
  summary?: React.ReactNode;
  /** Only sets how it starts. */
  open?: boolean;
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details id={id} open={open} className="group/row scroll-mt-20">
      <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 px-4 py-2 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <h3 className="min-w-0 flex-1 font-medium">{title}</h3>
        {summary && <span className="max-w-[45%] text-right text-sm text-muted-foreground tabular-nums">{summary}</span>}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:duration-200 group-open/row:rotate-180" />
      </summary>
      <div className={cn("px-4 pt-1 pb-4", className)}>{children}</div>
    </details>
  );
}

/** Rows that belong together, in one surface instead of a stack of cards. */
export function DisclosureGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("divide-y overflow-clip rounded-xl border bg-card", className)}>{children}</div>;
}
