"use client";

import { Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDeals } from "./deals-provider";

export function SaveStatus() {
  const { saveStatus, retrySave } = useDeals();
  return (
    <div role="status" className="flex min-h-11 items-center text-sm text-muted-foreground">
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
        <Button variant="destructive" size="sm" onClick={retrySave}>
          Couldn&apos;t save, retry
        </Button>
      )}
    </div>
  );
}
