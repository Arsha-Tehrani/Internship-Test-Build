"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Switch } from "@base-ui/react/switch";
import { Lock, LockOpen, Pencil } from "lucide-react";
import { useId, useState } from "react";
import { useDeals } from "@/components/app/deals-provider";
import { Button } from "@/components/ui/button";
import { resolveSetting, SETTING_FIELDS } from "@/lib/deal";
import { inputText } from "@/lib/field-text";
import { cn } from "@/lib/utils";
import { CURVE_KEYS } from "./groups";
import { SettingRow } from "./setting-row";

/**
 * The two curve values, behind a switch. Turning the lock off asks first. Turning it back on doesn't.
 * The lock only stops edits by accident: changed values stay in use while it is on.
 */
export function CurveLock({ locked, onChange }: { locked: boolean; onChange(locked: boolean): void }) {
  const [asking, setAsking] = useState(false);
  const id = useId();
  const Icon = locked ? Lock : LockOpen;

  return (
    <section aria-labelledby={`${id}-title`} className={cn("mt-2 mb-1 overflow-clip rounded-lg border transition-colors", !locked && "border-check")}>
      <div className={cn("flex items-center gap-3 px-3 py-1.5 transition-colors", locked ? "bg-muted" : "bg-check-soft")}>
        <Icon aria-hidden className={cn("size-4 shrink-0", locked ? "text-muted-foreground" : "text-check")} />
        <div className="min-w-0 flex-1">
          <h4 className="font-medium">
            <label id={`${id}-title`} htmlFor={id} className="cursor-pointer">Lock the score curves</label>
          </h4>
          <p id={`${id}-state`} role="status" className={cn("text-sm", locked ? "text-muted-foreground" : "text-check")}>
            {locked ? "Locked" : "Unlocked until you leave this page"}
          </p>
        </div>
        <Switch.Root
          id={id}
          checked={locked}
          onCheckedChange={(on) => (on ? onChange(true) : setAsking(true))}
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-state`}
          className="group flex h-11 w-12 shrink-0 cursor-pointer items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span className="flex h-7 w-12 items-center rounded-full bg-input p-0.5 transition-colors group-data-checked:bg-primary">
            <Switch.Thumb className="size-6 rounded-full bg-white shadow-sm transition-transform data-checked:translate-x-5" />
          </span>
        </Switch.Root>
      </div>

      <p className="px-3 pt-2 text-sm text-muted-foreground">These exponents stay fixed when you change a minimum.</p>
      <div className="divide-y px-3">
        {CURVE_KEYS.map((key) => (locked ? <LockedValue key={key} name={key} /> : <SettingRow key={key} name={key} />))}
      </div>

      <AlertDialog.Root open={asking} onOpenChange={setAsking}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-30 bg-foreground/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-[-webkit-touch-callout:none]:absolute supports-[-webkit-touch-callout:none]:min-h-dvh" />
          <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-40 w-96 max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-card p-5 shadow-2xl outline-none transition-[scale,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <span aria-hidden className="mb-3 flex size-10 items-center justify-center rounded-full bg-check-soft text-check">
              <LockOpen className="size-5" />
            </span>
            <AlertDialog.Title className="text-lg leading-6 font-semibold">Are you sure you want to change these?</AlertDialog.Title>
            <AlertDialog.Description className="mt-1.5 text-muted-foreground">
              They decide how every score is worked out, so houses can change places in your list. Profits, returns and what qualifies stay the same.
            </AlertDialog.Description>
            <div className="mt-5 flex gap-2">
              <AlertDialog.Close render={<Button variant="outline" className="flex-1 bg-card" />}>Keep locked</AlertDialog.Close>
              <AlertDialog.Close render={<Button className="flex-1" />} onClick={() => onChange(false)}>
                Yes, unlock
              </AlertDialog.Close>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </section>
  );
}

function LockedValue({ name }: { name: (typeof CURVE_KEYS)[number] }) {
  const { settings } = useDeals();
  const field = SETTING_FIELDS[name];
  const { value, source } = resolveSetting(name, settings);
  return (
    <dl className="grid sm:grid-cols-[1fr_auto] gap-x-3 py-2.5">
      <dt className="font-medium">{field.label}</dt>
      <dd className="font-medium tabular-nums">
        <span className="sr-only">Locked at </span>
        {inputText(field, value)}
      </dd>
      {source === "settings" ? (
        <dd className="sm:col-span-2 flex items-center gap-1 text-sm text-changed">
          <Pencil aria-hidden className="size-3.5" /> Changed. Default: {inputText(field, field.value)}
        </dd>
      ) : (
        <dd className="sm:col-span-2 max-w-prose text-sm text-muted-foreground">{field.note} Our assumption.</dd>
      )}
    </dl>
  );
}
