export type SaveStatus = "idle" | "saving" | "saved" | "error";
type Job = () => Promise<void>;

interface Entry {
  /** The newest save that has not been sent yet, or that failed. */
  next: Job | null;
  timer: ReturnType<typeof setTimeout> | null;
  running: number;
  failed: boolean;
}

/**
 * Saves about half a second after the last change.
 * Each key (settings, one house, one shortlist item) sends one save at a time,
 * and only the newest waiting one, so an older save can't land on top of a newer one.
 */
export class SaveQueue {
  private entries = new Map<string, Entry>();

  constructor(private onStatus: (status: SaveStatus) => void, private delay = 500) {}

  add(key: string, job: Job, delay = this.delay) {
    const entry = this.entries.get(key) ?? { next: null, timer: null, running: 0, failed: false };
    this.entries.set(key, entry);
    if (entry.timer) clearTimeout(entry.timer);
    entry.next = job;
    entry.failed = false;
    entry.timer = setTimeout(() => {
      entry.timer = null;
      if (entry.running === 0) void this.send(entry);
    }, delay);
    this.report();
  }

  /** Sends every waiting save right away. Used when the page is closing. */
  flush() {
    for (const entry of this.entries.values()) {
      if (entry.timer) clearTimeout(entry.timer);
      entry.timer = null;
      if (entry.next) void this.send(entry);
    }
  }

  retry() {
    for (const entry of this.entries.values()) if (entry.failed && entry.running === 0) void this.send(entry);
  }

  private async send(entry: Entry) {
    const job = entry.next;
    if (!job) return;
    entry.next = null;
    entry.failed = false;
    entry.running += 1;
    this.report();
    try {
      await job();
    } catch {
      // Keep it for a retry, unless something newer is already waiting.
      if (!entry.next) {
        entry.next = job;
        entry.failed = true;
      }
    }
    entry.running -= 1;
    if (entry.next && !entry.failed && !entry.timer && entry.running === 0) void this.send(entry);
    this.report();
  }

  private report() {
    const all = [...this.entries.values()];
    if (all.some((e) => e.running > 0 || (e.next && !e.failed))) this.onStatus("saving");
    else if (all.some((e) => e.failed)) this.onStatus("error");
    else this.onStatus("saved");
  }
}
