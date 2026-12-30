"use client";

import { Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRef } from "react";
import { useDeals } from "./deals-provider";

export function SaveStatus() {
  const { saveStatus, retrySave } = useDeals();
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} role="status" tabIndex={-1} className="flex min-h-11 items-center text-sm text-muted-foreground outline-none">
      {saveStatus === "saving" && (
        <span className="flex items-center gap-1.5">
          <LoaderCircle aria-hidden className="size-4 animate-spin" /> Saving
        </span>
      )}
      {saveStatus === "saved" && (
        <span className="flex items-center gap-1.5">
          <Check aria-hidden className="size-4" /> Saved
        </span>
      )}
      {saveStatus === "error" && (
        <Button variant="destructive" size="sm" onClick={() => {
            retrySave();
            // This button is about to disappear, so give the keyboard somewhere to be.
            box.current?.focus();
          }}>
          Couldn&apos;t save, retry
        </Button>
      )}
    </div>
  );
}
