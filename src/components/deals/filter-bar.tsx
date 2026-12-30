import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { formatMoney } from "@/lib/deal";
import { cn } from "@/lib/utils";
import type { FilterOptions, Filters } from "./filter-deals";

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
    <div id={id} role="group" aria-label="Filters" className={cn("grid-cols-2 gap-3 md:grid-cols-5", className)}>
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
    </div>
  );
}
