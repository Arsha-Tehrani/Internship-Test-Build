import { useEffect, useState } from "react";

/** Keeps the last value a moment after it becomes null, so what it draws can fade out instead of vanishing. */
export function useLinger<T>(value: T | null, ms = 200): T | null {
  const [kept, setKept] = useState(value);
  if (value !== null && value !== kept) setKept(value);
  useEffect(() => {
    if (value !== null) return;
    const timer = setTimeout(() => setKept(null), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return value ?? kept;
}
