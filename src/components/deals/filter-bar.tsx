import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/deal";
import { cn } from "@/lib/utils";
import { readCash, type FilterOptions, type Filters } from "./filter-deals";

interface Option {
  value: string | number;
  text: string;
  disabled?: boolean;
}

function FilterSelect({ label, any, value, options, onChange, className }: {
  label: string;
  /** What the "no filter" choice says. */
  any: string;
  value: string | number | null;
  options: Option[];
  onChange(value: string | null): void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value || null)}
          className={cn(
            "h-11 w-full appearance-none truncate rounded-lg border border-input bg-card pr-9 pl-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring",
            value !== null && "border-primary font-medium",
          )}
        >
          <option value="">{any}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.text}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-3.5 right-3 size-4 text-muted-foreground" />
      </div>
    </div>
  );
}

/** Takes effect when she is done typing. On every key, "170000" would pass through "$1" and empty the list. */
function CashLimit({ value, onChange }: { value: number | null; onChange(value: number | null): void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);
  const finish = () => {
    if (draft === null) return;
    const amount = draft.trim() === "" ? null : readCash(draft);
    const wrong = draft.trim() !== "" && amount === null;
    setProblem(wrong);
    if (wrong) return;
    setDraft(null);
    onChange(amount);
  };
  return (
    <div className="col-span-2 min-w-0 md:col-span-1">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        Cash available
      </label>
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        placeholder="No limit"
        className={cn("bg-card px-3 tabular-nums", value !== null && "border-primary font-medium")}
        value={draft ?? (value === null ? "" : formatMoney(value))}
        aria-invalid={problem || undefined}
        aria-describedby={`${id}-help`}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={finish}
        onKeyDown={(event) => event.key === "Enter" && finish()}
      />
      <p id={`${id}-help`} role={problem ? "alert" : undefined} className={cn("mt-1 text-xs", problem ? "font-medium text-destructive" : "text-muted-foreground")}>
        {problem ? "Enter a dollar amount, such as 170000." : "Includes purchase, renovations and transaction costs."}
      </p>
    </div>
  );
}

export function FilterBar({ id, filters, options, onChange, className }: {
  id: string;
  filters: Filters;
  options: FilterOptions;
  onChange(change: Partial<Filters>): void;
  className?: string;
}) {
  const { minPrice, maxPrice } = filters;
  const number = (value: string | null) => (value === null ? null : Number(value));
  return (
    <div id={id} role="group" aria-label="Filters" className={cn("grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6", className)}>
      <FilterSelect
        label="City"
        any="Any city"
        className="col-span-2 md:col-span-1"
        value={filters.city}
        options={options.cities.map((city) => ({ value: city, text: city }))}
        onChange={(city) => onChange({ city })}
      />
      <FilterSelect
        label="Lowest price"
        any="No minimum"
        value={minPrice}
        options={options.prices.map((p) => ({ value: p, text: formatMoney(p), disabled: maxPrice !== null && p > maxPrice }))}
        onChange={(value) => onChange({ minPrice: number(value) })}
      />
      <FilterSelect
        label="Highest price"
        any="No maximum"
        value={maxPrice}
        options={options.prices.map((p) => ({ value: p, text: formatMoney(p), disabled: minPrice !== null && p < minPrice }))}
        onChange={(value) => onChange({ maxPrice: number(value) })}
      />
      <FilterSelect
        label="Beds"
        any="Any beds"
        value={filters.minBeds}
        options={options.beds.map((beds) => ({ value: beds, text: `${beds} or more` }))}
        onChange={(value) => onChange({ minBeds: number(value) })}
      />
      <FilterSelect
        label="Property type"
        any="Any type"
        value={filters.propertyType}
        options={options.propertyTypes.map((type) => ({ value: type, text: type }))}
        onChange={(propertyType) => onChange({ propertyType })}
      />
      {/* A new key drops half-typed text when the limit changes from outside, such as by Clear filters. */}
      <CashLimit key={filters.maxCash ?? "none"} value={filters.maxCash} onChange={(maxCash) => onChange({ maxCash })} />
      <p className="col-span-full text-xs text-muted-foreground">Price filters use the assumed purchase price, which defaults to the asking price.</p>
    </div>
  );
}
