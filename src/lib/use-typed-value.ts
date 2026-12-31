import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Field } from "@/lib/deal";
import { inputText, parseInput } from "@/lib/field-text";

/**
 * The text box behind every number: results follow each keystroke, and if the text turns out wrong,
 * the value from before typing comes back.
 */
export function useTypedValue({ field, value, onChange, onReset, onInvalidChange }: {
  field: Field;
  value: number | null;
  onChange(value: number): void;
  onReset(): void;
  onInvalidChange?(invalid: boolean): void;
}) {
  // What is being typed. null means the box simply shows the saved value.
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  /** The value when typing began. undefined when nothing is being typed. */
  const before = useRef<number | null | undefined>(undefined);

  const typed = draft === null ? null : parseInput(field, draft);
  const problem = typed && "problem" in typed ? typed.problem : null;

  const stopTyping = () => {
    onInvalidChange?.(false);
    setDraft(null);
    before.current = undefined;
  };
  const type = (text: string) => {
    if (before.current === undefined) before.current = value;
    setDraft(text);
    const next = parseInput(field, text);
    onInvalidChange?.("problem" in next);
    if ("value" in next) onChange(next.value);
    else if (onInvalidChange) return;
    else if (before.current === null) onReset();
    else if (before.current !== value) onChange(before.current);
  };

  // On a slow connection she can type before the page's scripts arrive. Use what is in the box.
  const pickUpEarlyTyping = useEffectEvent(() => {
    const box = input.current;
    if (!box || box.value === inputText(field, value)) return;
    type(box.value);
    if (document.activeElement !== box && !onInvalidChange) stopTyping();
  });
  useEffect(() => pickUpEarlyTyping(), []);

  return {
    problem,
    stopTyping,
    input: {
      ref: input,
      inputMode: "decimal" as const,
      autoComplete: "off",
      "aria-invalid": problem ? (true as const) : undefined,
      value: draft ?? inputText(field, value),
      onFocus: (event: React.FocusEvent<HTMLInputElement>) => event.target.select(),
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => type(event.target.value),
      onBlur: () => { if (!problem || !onInvalidChange) stopTyping(); },
      onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      },
    },
  };
}
