import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { NO_FILTERS, readState, writeState, type ListState } from "./filter-deals";

/**
 * The strategy, filters and sort live in the address, so the back button brings them back.
 * This copy covers a plain link back to "/". It is gone after a refresh.
 */
let lastQuery = "";

const PREVIEW = "preview";
const address = (query: string) => (query ? `/?${query}` : "/");

/** Next.js picks up pushState and replaceState and re-renders. No server call. */
export function useListState() {
  const params = useSearchParams();
  const query = writeState(readState(params));
  const preview = params.get(PREVIEW);
  const state = useMemo(() => readState(new URLSearchParams(query)), [query]);
  const arrived = useRef(false);
  /** What the state should be. The address can lag behind for a moment. */
  const latest = useRef(query);
  /** Queries we put in the address that Next.js has not shown us yet. */
  const written = useRef<string[]>([]);
  /** True when opening the preview added a step to the history, so closing it can take that step back. */
  const pushed = useRef(false);

  const show = useCallback((next: string) => {
    if (next === latest.current) return;
    latest.current = lastQuery = next;
    written.current.push(next);
    window.history.replaceState(null, "", address(next));
  }, []);

  useEffect(() => {
    const ours = written.current.lastIndexOf(query);
    written.current.splice(0, ours + 1);
    if (!arrived.current && query === "" && lastQuery !== "") show(lastQuery);
    // Not ours, so it came from a link or the back button.
    else if (ours === -1) latest.current = lastQuery = query;
    arrived.current = true;
  }, [query, show]);

  useEffect(() => {
    if (preview === null) pushed.current = false;
  }, [preview]);

  const change = useCallback((next: Partial<ListState>) => {
    // Not from the address, or two quick changes would undo each other.
    show(writeState(readState(new URLSearchParams(writeState({ ...readState(new URLSearchParams(latest.current)), ...next })))));
  }, [show]);

  const clear = useCallback(() => {
    change(NO_FILTERS);
    // The button that was pressed is about to disappear, so give keyboard focus a place to go.
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [change]);

  /** Opening is a step in the history, so the phone's back button closes the preview instead of leaving the page. */
  const openPreview = useCallback((id: string) => {
    const next = new URLSearchParams(latest.current);
    next.set(PREVIEW, id);
    pushed.current = true;
    window.history.pushState(null, "", address(next.toString()));
  }, []);

  const closePreview = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", address(latest.current));
    }
  }, []);

  return { state, preview, change, clear, openPreview, closePreview };
}
