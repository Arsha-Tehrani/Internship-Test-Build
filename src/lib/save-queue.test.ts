import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SaveQueue, type SaveStatus } from "./save-queue";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** A save that finishes when we say so. */
function manual(log: string[], name: string) {
  let finish!: () => void, fail!: () => void;
  const job = () => {
    log.push(name);
    return new Promise<void>((resolve, reject) => { finish = resolve; fail = () => reject(new Error("offline")); });
  };
  return { job, finish: () => finish(), fail: () => fail() };
}

const setup = () => {
  const statuses: SaveStatus[] = [];
  return { statuses, queue: new SaveQueue((s) => statuses.push(s)), log: [] as string[] };
};

describe("SaveQueue", () => {
  it("waits half a second after the last change and sends only the newest", async () => {
    const { queue, log, statuses } = setup();
    queue.add("a", async () => void log.push("one"));
    await vi.advanceTimersByTimeAsync(400);
    queue.add("a", async () => void log.push("two"));
    await vi.advanceTimersByTimeAsync(499);
    expect(log).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toEqual(["two"]);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("never sends a newer save while an older one is still going", async () => {
    const { queue, log, statuses } = setup();
    const first = manual(log, "one"), second = manual(log, "two");
    queue.add("a", first.job);
    await vi.advanceTimersByTimeAsync(500);
    queue.add("a", second.job);
    await vi.advanceTimersByTimeAsync(2000);
    expect(log).toEqual(["one"]);
    first.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(log).toEqual(["one", "two"]);
    expect(statuses.at(-1)).toBe("saving");
    second.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("reports a failure and can retry it", async () => {
    const { queue, log, statuses } = setup();
    const save = manual(log, "one");
    queue.add("a", save.job);
    await vi.advanceTimersByTimeAsync(500);
    save.fail();
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toBe("error");
    queue.retry();
    save.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(log).toEqual(["one", "one"]);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("drops a failed save when a newer one is waiting", async () => {
    const { queue, log, statuses } = setup();
    const first = manual(log, "one"), second = manual(log, "two");
    queue.add("a", first.job);
    await vi.advanceTimersByTimeAsync(500);
    queue.add("a", second.job);
    first.fail();
    await vi.advanceTimersByTimeAsync(500);
    second.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(log).toEqual(["one", "two"]);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("keeps showing an error while another key saves fine", async () => {
    const { queue, log, statuses } = setup();
    const bad = manual(log, "bad");
    queue.add("a", bad.job);
    queue.add("b", async () => void log.push("good"));
    await vi.advanceTimersByTimeAsync(500);
    bad.fail();
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toBe("error");
  });

  it("sends waiting saves at once when the page closes", async () => {
    const { queue, log } = setup();
    queue.add("a", async () => void log.push("one"));
    queue.flush();
    expect(log).toEqual(["one"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(log).toEqual(["one"]);
  });
});
