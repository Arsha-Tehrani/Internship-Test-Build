import { useId } from "react";
import { cn } from "@/lib/utils";

/** Pick one of a few. Real radio buttons underneath, so arrow keys and screen readers just work. */
export function Segmented<T extends string>({ label, value, options, onChange, className }: {
  label: string;
  value: T;
  options: readonly { value: T; text: string }[];
  onChange(value: T): void;
  className?: string;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex h-11 rounded-lg bg-[#e3e8ef]", className)}>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "relative flex h-11 min-w-11 flex-1 cursor-pointer items-center justify-center px-3 text-sm font-medium",
            option.value === value ? "font-semibold text-primary" : "text-changed",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="absolute inset-[3px] cursor-pointer appearance-none rounded-md outline-none checked:bg-card checked:shadow-sm focus-visible:ring-3 focus-visible:ring-ring"
          />
          <span className="pointer-events-none relative">{option.text}</span>
        </label>
      ))}
    </div>
  );
}
