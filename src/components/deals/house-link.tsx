import Link from "next/link";
import { cn } from "@/lib/utils";

export const openerId = (id: string) => `open-${id}`;

/**
 * A normal link to the house, so a new tab, a long press and a tap before the scripts arrive all work.
 * A plain click opens the quick preview instead. The link covers the whole card or row around it.
 */
export function HouseLink({ id, onPreview, className, children }: {
  id: string;
  onPreview(id: string): void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      id={openerId(id)}
      href={`/house/${id}`}
      aria-haspopup="dialog"
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onPreview(id);
      }}
      className={cn("scroll-mt-20 scroll-mb-40 outline-none after:absolute after:inset-0", className)}
    >
      {children}
    </Link>
  );
}
