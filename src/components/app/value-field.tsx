"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { sliderRange, type Field } from "@/lib/deal";
import { fieldText, inputText, parseInput } from "@/lib/field-text";
import { cn } from "@/lib/utils";
import { AdjustedBadge } from "./badges";

interface Props {
  field: Field;
  value: number | null;
  /** What a reset goes back to. */
  original: number | null;
  /** Where the original came from, e.g. "Listing", "Settings" or "Default". */
  originalName: string;
  changed: boolean;
  onChange(value: number): void;
  onReset(): void;
  /** Extra line under the field, such as a source link. */
  children?: React.ReactNode;
  className?: string;
}

/** A slider and a text box for the same value. */
export function ValueField({ field, value, original, originalName, changed, onChange, onReset, children, className }: Props) {
  const id = useId();
  // What is being typed. null means the box simply shows the saved value.
  const [draft, setDraft] = useState<string | null>(null);

  const slider = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** The value when typing began. undefined when nothing is being typed. */
  const before = useRef<number | null | undefined>(undefined);

  const unit = field.per ?? (field.unit === "months" ? "months" : null);
  const typed = draft === null ? null : parseInput(field, draft);
  const problem = typed && "problem" in typed ? typed.problem : null;
  const range = sliderRange(field, original, value);
  // Grows to fit a large typed value, but never shrinks, or the slider would run away from the finger.
  const [top, setTop] = useState(range.max);
  if (range.max > top) setTop(range.max);

  const stopTyping = () => {
    setDraft(null);
    before.current = undefined;
  };
  /** Results follow every keystroke. If the text turns out wrong, the value from before typing comes back. */
  const type = (text: string) => {
    if (before.current === undefined) before.current = value;
    setDraft(text);
    const next = parseInput(field, text);
    if ("value" in next) onChange(next.value);
    else if (before.current === null) onReset();
    else if (before.current !== value) onChange(before.current);
  };

  // On a slow connection she can type before the page's scripts arrive. Use what is in the box.
  const pickUpEarlyTyping = useEffectEvent(() => {
    const box = input.current;
    if (!box || box.value === inputText(field, value)) return;
    type(box.value);
    if (document.activeElement !== box) stopTyping();
  });
  useEffect(() => pickUpEarlyTyping(), []);

  return (
    <div role="group" aria-labelledby={`${id}-label`} className={cn("space-y-1", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <label id={`${id}-label`} htmlFor={id} className="block font-medium">
            {field.label}
          </label>
          <p id={`${id}-help`} className="text-sm text-muted-foreground">
            {field.help}
          </p>
        </div>
        <div className="w-32 shrink-0">
          <Input
            ref={input}
            id={id}
            inputMode="decimal"
            autoComplete="off"
            className="bg-card text-right tabular-nums"
            aria-describedby={problem ? `${id}-problem` : `${id}-help`}
            aria-invalid={problem ? true : undefined}
            value={draft ?? inputText(field, value)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => type(event.target.value)}
            onBlur={stopTyping}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
          {unit && <p className="mt-0.5 text-right text-xs text-muted-foreground">{unit}</p>}
        </div>
      </div>

      <Slider
        ref={slider}
        min={range.min}
        max={top}
        step={field.step}
        value={[value ?? range.min]}
        thumbLabel={`${field.label} slider`}
        thumbValueText={fieldText(field, value)}
        onValueChange={(next) => {
          stopTyping();
          onChange(Number((Array.isArray(next) ? next[0] : (next as number)).toPrecision(12)));
        }}
      />

      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
      {changed && (
        <div className="flex flex-wrap items-center gap-x-3">
          <AdjustedBadge />
          <span className="text-sm text-muted-foreground">
            {originalName}: {fieldText(field, original)}
          </span>
          <Button
            variant="link"
            size="sm"
            className="px-1"
            onClick={() => {
              stopTyping();
              setTop(sliderRange(field, original, original).max);
              onReset();
              // This button is about to disappear, so give the keyboard somewhere to be.
              slider.current?.querySelector<HTMLInputElement>('input[type="range"]')?.focus({ preventScroll: true });
            }}
          >
            <RotateCcw aria-hidden /> Reset<span className="sr-only"> {field.label}</span>
          </Button>
        </div>
      )}
      {children}
    </div>
  );
}
