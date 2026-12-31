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
    <div role="radiogroup" aria-label={label} className={cn("relative flex h-11 rounded-lg bg-track", className)}>
      {/* One picked shape that slides, instead of one per option that jumps. The options are equally wide. */}
      <span aria-hidden className="absolute inset-y-0 left-0 p-[3px] motion-safe:transition-transform motion-safe:duration-200"
        style={{ width: `${100 / options.length}%`, transform: `translateX(${options.findIndex((option) => option.value === value) * 100}%)` }}>
        <span className="block h-full rounded-md bg-picked shadow-sm" />
      </span>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "relative flex h-11 min-w-11 flex-1 basis-0 cursor-pointer items-center justify-center px-3 text-sm font-medium motion-safe:transition-colors motion-safe:duration-200",
            option.value === value ? "font-semibold text-primary" : "text-changed",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="absolute inset-[3px] cursor-pointer appearance-none rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring"
          />
          <span className="pointer-events-none relative">{option.text}</span>
        </label>
      ))}
    </div>
  );
}
