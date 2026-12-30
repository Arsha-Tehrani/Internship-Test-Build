import { redirect } from "next/navigation";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AppData } from "@/components/app/app-data";
import { loadAppData } from "@/lib/data/server";

vi.mock("@/lib/data/server", () => ({ loadAppData: vi.fn() }));

const props = { brand: null, children: null };
const log = vi.spyOn(console, "error");
beforeEach(() => void log.mockImplementation(() => {}));
afterEach(() => void log.mockReset());

test("a signal from Next.js is passed on, not logged as a failure", async () => {
  // Next.js steers with errors. Ours once caught one, so every build logged a failure that wasn't real.
  vi.mocked(loadAppData).mockImplementation(async () => redirect("/elsewhere"));
  await expect(AppData(props)).rejects.toThrow("NEXT_REDIRECT");
  expect(log).not.toHaveBeenCalled();
});

test("a real failure is logged by name only, so a connection string can't leak", async () => {
  vi.mocked(loadAppData).mockRejectedValue(new TypeError("can't reach postgresql://user:secret@host/db"));
  await expect(AppData(props)).resolves.toBeTruthy();
  expect(log).toHaveBeenCalledOnce();
  expect(log.mock.calls[0].join(" ")).toBe("Could not load app data: TypeError");
});
