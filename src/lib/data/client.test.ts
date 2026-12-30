import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dataClient } from "./client";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

it("sends each save to its own address and keeps it alive while the page closes", async () => {
  await dataClient.saveSettings({ k: 0.5 }, 5);
  await dataClient.saveHouse("P001", { price: 100_000 }, 6);
  await dataClient.setShortlisted("a/b", true);
  await dataClient.setShortlisted("P001", false);

  expect(fetchMock.mock.calls.map(([url, init]) => [init?.method, url, init?.body])).toEqual([
    ["PUT", "/api/settings", '{"changes":{"k":0.5},"editedAt":5}'],
    ["PUT", "/api/houses/P001", '{"changes":{"price":100000},"editedAt":6}'],
    ["PUT", "/api/shortlist/a%2Fb", undefined],
    ["DELETE", "/api/shortlist/P001", undefined],
  ]);
  expect(fetchMock.mock.calls.every(([, init]) => init?.keepalive)).toBe(true);
});

it.each([400, 404, 413, 500])("rejects on %i, so the save queue can show an error", async (status) => {
  fetchMock.mockResolvedValue(new Response("{}", { status }));
  await expect(dataClient.saveSettings({}, 1)).rejects.toThrow(String(status));
});
