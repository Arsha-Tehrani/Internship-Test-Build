import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useState } from "react";

// Older browsers expose popstate but no index for multi-step traversals.
function navigationHistory() {
  return (window as Window & {
    navigation?: EventTarget & {
      currentEntry: NavigationHistoryEntry;
      entries(): NavigationHistoryEntry[];
    };
  }).navigation;
}

const fallback = { href: "/", label: "All deals", back: false };

export function useLeaveGuard(dirty: boolean) {
  const router = useRouter();
  const [origin, setOrigin] = useState(fallback);
  const [leave, setLeave] = useState<(() => void) | null>(null);

  useEffect(() => {
    const nav = navigationHistory();
    const prior = nav?.entries().find((entry) => entry.index === nav.currentEntry.index - 1);
    const query = new URLSearchParams(location.search);
    const from = query.get("from");
    const houses = query.get("houses");
    const context = prior?.sameDocument ? prior.url : null;
    const url = new URL(context || "/", location.origin);
    if (url.origin !== location.origin) return;
    const path = context ? url.pathname : from === "compare" || from === "shortlist" ? "/" + from : "/";
    if (!["/", "/compare", "/shortlist"].includes(path)) return;
    const label = path === "/" ? "All deals" : path === "/compare" ? "Compare" : "Shortlist";
    const search = context ? url.search : path === "/compare" && houses ? "?houses=" + encodeURIComponent(houses) : "";
    // Read history only after hydration.
    const frame = requestAnimationFrame(() => setOrigin({ href: path + search, label, back: !!context }));
    return () => cancelAnimationFrame(frame);
  }, []);

  useLayoutEffect(() => {
    if (!dirty) return;
    const navigation = navigationHistory();
    const start = navigation?.currentEntry.index;
    const page = location.href;
    let returning = false;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element && event.target.closest("a");
      if (!link || !link.href || link.target === "_blank" || link.hasAttribute("download")) return;
      if (link.pathname === location.pathname && link.search === location.search && link.origin === location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      setLeave(() => () => {
        if (link.dataset.return === "back") router.back();
        else if (link.origin === location.origin) router.push(link.pathname + link.search + link.hash);
        else location.assign(link.href);
      });
    };
    // Chromium can update the router before popstate. Intercept the traversal
    // there. WebKit cannot reliably replay a cancelled traverse, so let its
    // popstate handler restore the current entry instead.
    const navigate = (event: Event) => {
      const traversal = event as Event & { navigationType: string; destination: { sameDocument: boolean; index: number } };
      if (returning || !event.cancelable || traversal.navigationType !== "traverse" ||
          !traversal.destination.sameDocument || start === undefined) return;
      const delta = traversal.destination.index - start;
      if (!delta) return;
      event.preventDefault();
      setLeave(() => () => history.go(delta));
    };
    const pop = (event: PopStateEvent) => {
      // Restore the current entry before Next renders the destination. Replay
      // the original traversal only once the user has decided to leave.
      event.stopImmediatePropagation();
      if (returning && location.href === page) {
        returning = false;
        return;
      }
      const current = navigationHistory()?.currentEntry.index;
      const delta = start !== undefined && current !== undefined ? current - start : -1;
      if (!delta) return;
      returning = true;
      history.go(-delta);
      setLeave(() => () => history.go(delta));
    };
    const webkit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium/.test(navigator.userAgent);
    if (!webkit) navigation?.addEventListener("navigate", navigate, true);
    document.addEventListener("click", click, true);
    window.addEventListener("beforeunload", unload);
    window.addEventListener("popstate", pop, true);
    return () => {
      navigation?.removeEventListener("navigate", navigate, true);
      document.removeEventListener("click", click, true);
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("popstate", pop, true);
    };
  }, [dirty, router]);

  return {
    origin,
    back: () => router.back(),
    confirming: !!leave,
    stay: () => setLeave(null),
    proceed: () => {
      setLeave(null);
      // Let React remove the guard after applying or discarding.
      if (leave) requestAnimationFrame(leave);
    },
  };
}
