"use client";

import { Bookmark, ListOrdered, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Deals", icon: ListOrdered, active: (path: string) => path === "/" || path.startsWith("/house") },
  { href: "/shortlist", label: "Shortlist", icon: Bookmark, active: (path: string) => path.startsWith("/shortlist") || path.startsWith("/compare") },
  { href: "/settings", label: "Settings", icon: SlidersHorizontal, active: (path: string) => path.startsWith("/settings") },
];

/** A bar at the bottom on phones, where a thumb can reach it. In the header on wider screens. */
export function SiteNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent md:pb-0"
    >
      <ul className="flex md:gap-1">
        {LINKS.map(({ href, label, icon: Icon, active }) => {
          const current = active(path);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset md:h-11 md:flex-row md:gap-2 md:rounded-lg md:px-3 md:text-sm md:hover:bg-muted",
                  current && "font-semibold text-primary shadow-[inset_0_2px_0_var(--primary)] md:shadow-[inset_0_-2px_0_var(--primary)]",
                )}
              >
                <Icon aria-hidden className="size-5 md:size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
