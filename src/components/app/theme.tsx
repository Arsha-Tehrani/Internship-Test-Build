"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const KEY = "theme";
const CHANGED = "theme-changed";

/** Runs before the first paint, so a saved dark theme never flashes white. Light is the default. */
const START = `try{if(localStorage.getItem("${KEY}")==="dark")document.documentElement.classList.add("dark")}catch{}`;

export function ThemeScript() {
  // React warns about running scripts it renders in the browser. By then this one has already run.
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: START }} />;
}

const isDark = () => document.documentElement.classList.contains("dark");
const apply = (dark: boolean) => {
  document.documentElement.classList.toggle("dark", dark);
  window.dispatchEvent(new Event(CHANGED));
};
function watch(tell: () => void) {
  // Another tab switched it.
  const onStorage = (event: StorageEvent) => { if (event.key === KEY) apply(event.newValue === "dark"); };
  window.addEventListener(CHANGED, tell);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGED, tell);
    window.removeEventListener("storage", onStorage);
  };
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(watch, isDark, () => false);
  const Icon = dark ? Sun : Moon;
  function toggle() {
    apply(!dark);
    try {
      localStorage.setItem(KEY, dark ? "light" : "dark");
    } catch {
      // Storage can be turned off. The switch still works until she leaves.
    }
  }
  return (
    <Button variant="ghost" size="icon" aria-label="Dark mode" aria-pressed={dark} title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggle}>
      <Icon aria-hidden className="size-5!" />
    </Button>
  );
}
