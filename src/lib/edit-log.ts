/**
 * The newest edit of each item (settings, one house, one shortlist entry), kept in this browser.
 * It covers what the server can't: a refresh that loads before the last save has landed,
 * a save that failed, and other open tabs that need to hear about a change.
 */
export interface Edit {
  value: unknown;
  editedAt: number;
  /** Set once the server has it. */
  savedAt?: number;
}

type Store = Pick<Storage, "getItem" | "setItem" | "key" | "length">;

const PREFIX = "deal-ranker:";

/** "deal-ranker:settings" becomes "settings". null for anything that isn't ours. */
export const editKey = (storageKey: string | null) => (storageKey?.startsWith(PREFIX) ? storageKey.slice(PREFIX.length) : null);

export function parseEdit(text: string | null): Edit | null {
  try {
    const edit = JSON.parse(text ?? "null") as Edit | null;
    return edit && typeof edit.editedAt === "number" && edit.value !== undefined ? edit : null;
  } catch {
    return null;
  }
}

function write(store: Store, key: string, edit: Edit) {
  try {
    store.setItem(PREFIX + key, JSON.stringify(edit));
  } catch {
    // Storage can be full or turned off. Saving to the server still works without it.
  }
}

export function recordEdit(store: Store, key: string, value: unknown, editedAt: number) {
  write(store, key, { value, editedAt });
}

/** Does nothing if there has been a newer edit since. */
export function markSaved(store: Store, key: string, editedAt: number, savedAt: number) {
  const edit = parseEdit(store.getItem(PREFIX + key));
  if (edit?.editedAt === editedAt) write(store, key, { ...edit, savedAt });
}

export function allEdits(store: Store): [key: string, edit: Edit][] {
  const found: [string, Edit][] = [];
  for (let i = 0; i < store.length; i++) {
    const storageKey = store.key(i);
    const key = editKey(storageKey);
    const edit = key === null ? null : parseEdit(store.getItem(storageKey as string));
    if (key !== null && edit) found.push([key, edit]);
  }
  return found;
}

/**
 * Whether this page is missing the edit. One the server had before the page was asked for
 * is already in the data the page came with.
 */
export function isNews(edit: Edit, knownAt: number, pageAskedFor: number): boolean {
  return edit.editedAt > knownAt && (edit.savedAt === undefined || edit.savedAt >= pageAskedFor);
}
