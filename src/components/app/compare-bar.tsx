"use client";

import { ArrowRight, GitCompareArrows } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { MAX_COMPARE, MIN_COMPARE } from "@/components/shortlist/picks";
import { cn } from "@/lib/utils";

/** Floats above the phone navigation once there is something to compare. */
export function CompareBar({ ids }: { ids: readonly string[] }) {
  if (ids.length < MIN_COMPARE) return null;
  const tooMany = ids.length > MAX_COMPARE;
  return (
    <>
      {/* Room at the end of the page, so the button never covers the last row. */}
      <div aria-hidden className="h-16" />
      <div className="pointer-events-none fixed inset-x-0 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-200 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex justify-center px-4 md:bottom-6">
        <Link
          href={tooMany ? "/shortlist" : `/compare?houses=${ids.join(",")}`}
          className={cn(buttonVariants(), "pointer-events-auto min-h-12 rounded-full px-5 text-base shadow-lg shadow-overlay/20 motion-safe:transition-colors motion-safe:duration-200")}
        >
          <GitCompareArrows aria-hidden />
          {tooMany ? `Pick ${MAX_COMPARE} of ${ids.length} to compare` : `Compare ${ids.length} houses`}
          {tooMany && <ArrowRight aria-hidden />}
        </Link>
      </div>
    </>
  );
}
