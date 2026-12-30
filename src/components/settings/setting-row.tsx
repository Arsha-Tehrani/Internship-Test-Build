"use client";

import { Info, Pencil } from "lucide-react";
import { useId, useState } from "react";
import { useDeals } from "@/components/app/deals-provider";
import { SourceLinks } from "@/components/app/source-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resolveSetting, SETTING_FIELDS, type SettingKey } from "@/lib/deal";
import { inputText } from "@/lib/field-text";
import { useTypedValue } from "@/lib/use-typed-value";
import { cn } from "@/lib/utils";

/** One setting on one line: name, value, and an info button for everything else. */
export function SettingRow({ name, children }: { name: SettingKey; children?: React.ReactNode }) {
  const { settings, setSetting, resetSettings } = useDeals();
  const id = useId();
  const [open, setOpen] = useState(false);
  const field = SETTING_FIELDS[name];
  const { value, source } = resolveSetting(name, settings);
  const changed = source === "settings";
  const { input, problem, stopTyping } = useTypedValue({
    field, value, onChange: (next) => setSetting(name, next), onReset: () => resetSettings([name]),
  });
  const unit = field.per ?? (field.unit === "months" ? "months" : null);

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="py-1.5">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <label id={`${id}-label`} htmlFor={id} className="font-medium">
            {field.label}
          </label>
          {unit && <span className="block text-sm text-muted-foreground">{unit}</span>}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-expanded={open}
          aria-controls={`${id}-about`}
          aria-label={`About ${field.label}`}
          onClick={() => setOpen(!open)}
        >
          <Info aria-hidden />
        </Button>
        <Input
          {...input}
          id={id}
          className={cn("w-24 shrink-0 bg-card text-right font-medium tabular-nums", changed && "border-changed")}
          aria-describedby={problem ? `${id}-problem` : changed ? `${id}-changed` : undefined}
        />
      </div>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-right text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
      {changed && (
        <div className="flex items-center justify-between gap-2">
          <p id={`${id}-changed`} className="flex items-center gap-1 text-sm text-changed">
            <Pencil aria-hidden className="size-3.5" /> Changed. Default: {inputText(field, field.value)}
          </p>
          <Button
            variant="link"
            size="sm"
            className="-mr-3"
            onClick={() => {
              stopTyping();
              resetSettings([name]);
              // This button is about to disappear, so give the keyboard somewhere to be.
              document.getElementById(id)?.focus({ preventScroll: true });
            }}
          >
            Reset<span className="sr-only"> {field.label}</span>
          </Button>
        </div>
      )}
      {children}
      <div id={`${id}-about`} hidden={!open} className="mb-1 rounded-lg bg-muted px-3 py-2 text-sm">
        <p>{field.help}</p>
        {field.note && <p className="mt-1 text-muted-foreground">{field.note}</p>}
        <p className="mt-1 text-muted-foreground">Default: {inputText(field, field.value)}</p>
        <SourceLinks sources={field.sources} />
      </div>
    </div>
  );
}

export function SettingRows({ keys, className }: { keys: readonly SettingKey[]; className?: string }) {
  return (
    <div className={cn("divide-y", className)}>
      {keys.map((key) => (
        <SettingRow key={key} name={key} />
      ))}
    </div>
  );
}
