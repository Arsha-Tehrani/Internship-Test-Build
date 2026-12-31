"use client";

import { RotateCcw } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { sliderRange, type Field } from "@/lib/deal";
import { fieldText } from "@/lib/field-text";
import { useTypedValue } from "@/lib/use-typed-value";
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
  onInvalidChange?(invalid: boolean): void;
  /** Extra line under the field, such as a source link. */
  children?: React.ReactNode;
  className?: string;
}

/** A slider and a text box for the same value. */
export function ValueField({ field, value, original, originalName, changed, onChange, onReset, onInvalidChange, children, className }: Props) {
  const id = useId();
  // Touch starts a potential scroll. Only a deliberate horizontal drag changes the value.
  const gesture = useRef<{ x: number; y: number; axis?: "x" | "y" } | null>(null);
  const slider = useRef<HTMLDivElement>(null);
  const { input, problem, stopTyping } = useTypedValue({ field, value, onChange, onReset, onInvalidChange });

  const unit = field.per ?? (field.unit === "months" ? "months" : null);
  const range = sliderRange(field, original, value);
  // Grows to fit a large typed value, but never shrinks, or the slider would run away from the finger.
  const [top, setTop] = useState(range.max);
  if (range.max > top) setTop(range.max);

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
            {...input}
            id={id}
            className="bg-card text-right tabular-nums"
            aria-describedby={problem ? `${id}-problem` : `${id}-help`}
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
        onPointerDownCapture={(event) => {
          gesture.current = event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : null;
        }}
        onTouchStartCapture={(event) => {
          const finger = event.touches[0];
          gesture.current = { x: finger.clientX, y: finger.clientY };
        }}
        onValueChange={(next, details) => {
          const start = gesture.current;
          const event = details.event;
          if (start && (event.type.startsWith("touch") || event.type.startsWith("pointer"))) {
            const finger = "changedTouches" in event ? event.changedTouches[0] : event as PointerEvent;
            const dx = Math.abs(finger.clientX - start.x);
            const dy = Math.abs(finger.clientY - start.y);
            if (!start.axis && Math.max(dx, dy) >= 10) start.axis = dx > dy * 1.5 ? "x" : "y";
            if (start.axis !== "x") {
              details.cancel();
              return;
            }
          }
          stopTyping();
          onChange(Number((Array.isArray(next) ? next[0] : (next as number)).toPrecision(12)));
        }}
      />

      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
      {(changed || problem) && (
        <div className="flex flex-wrap items-center gap-x-3">
          {changed && <AdjustedBadge />}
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
