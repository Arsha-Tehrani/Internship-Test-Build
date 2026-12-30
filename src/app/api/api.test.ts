import { eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import properties from "../../../data/properties.json";
import type { Db } from "@/db/client";
import { listingOverrides, shortlistItems, visitorSettings } from "@/db/schema";
import { seedListings } from "@/db/seed";
import { createTestDb } from "@/db/test-db";
import { loadAppData } from "@/lib/data/server";
import { parseSeed } from "@/lib/seed-data";
import { PUT as putHouse } from "./houses/[id]/route";
import { PUT as putSettings } from "./settings/route";
import { DELETE as deleteShortlist, PUT as putShortlist } from "./shortlist/[id]/route";

const MAYA = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const T = Date.UTC(2026, 11, 1);

// The only two stand-ins: which database to use, and the cookies Next.js reads for a page.
const state = vi.hoisted(() => ({ getDb: (): unknown => null, pageVisitor: undefined as string | undefined }));
vi.mock("@/db/client", () => ({ getDb: () => state.getDb() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (state.pageVisitor ? { value: state.pageVisitor } : undefined) }),
}));

let db: Db;

beforeAll(async () => {
  db = await createTestDb();
  await seedListings(db, parseSeed(properties));
});

beforeEach(async () => {
  state.getDb = () => db;
  await db.execute(sql`truncate visitor_settings, listing_overrides, shortlist_items`);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function request(method: string, body?: unknown, visitor: string | null = MAYA, url = "http://localhost:3201/api") {
  return new NextRequest(url, {
    method,
    headers: { host: "localhost:3201", ...(visitor && { cookie: `visitor_id=${visitor}` }) },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}
const context = (id: string) => ({ params: Promise.resolve({ id }) });

const settings = (body: unknown, visitor?: string | null) => putSettings(request("PUT", body, visitor));
const house = (id: string, body: unknown, visitor?: string | null) => putHouse(request("PUT", body, visitor), context(id));
const save = (id: string, visitor?: string | null) => putShortlist(request("PUT", undefined, visitor), context(id));
const unsave = (id: string, visitor?: string | null) => deleteShortlist(request("DELETE", undefined, visitor), context(id));

function load(visitor: string | undefined = MAYA) {
  state.pageVisitor = visitor;
  return loadAppData();
}

describe("reading back", () => {
  it("returns saved settings, house changes and shortlist", async () => {
    expect((await settings({ changes: { flipTarget: 0.15, "taxRate.TX": 0.02 }, editedAt: T })).status).toBe(204);
    expect((await house("P001", { changes: { price: 150_000.5, repairs: 0 }, editedAt: T })).status).toBe(204);
    expect((await save("P002")).status).toBe(204);

    const data = await load();
    expect(data.settings).toEqual({ flipTarget: 0.15, "taxRate.TX": 0.02 });
    expect(data.houses).toEqual({ P001: { price: 150_000.5, repairs: 0 } });
    expect(data.shortlist).toEqual(["P002"]);
  });

  it("returns every listing exactly as in the seed, in id order", async () => {
    const expected = parseSeed(properties).sort((a, b) => a.id.localeCompare(b.id));
    expect((await load()).listings).toEqual(expected);
  });

  it("returns listings and nothing else when the page has no valid cookie", async () => {
    await settings({ changes: { k: 1 }, editedAt: T });
    for (const visitor of ["", "not-a-uuid"]) {
      const data = await load(visitor);
      expect(data.listings).toHaveLength(30);
      expect(data).toMatchObject({ settings: {}, houses: {}, shortlist: [] });
    }
  });

  it("drops stored keys and values it does not know instead of crashing", async () => {
    const bad = { k: 0.5, gone: 1, flipTarget: 99, rentalTarget: "0.1", vacancyRate: null };
    await db.execute(sql`insert into visitor_settings (visitor_id, changes) values (${MAYA}, ${JSON.stringify(bad)}::jsonb)`);
    for (const [id, stored] of [["P001", "null"], ["P002", "[1,2]"], ["P003", '"text"'], ["P004", '{"price":200000,"x":1}']]) {
      await db.execute(sql`insert into listing_overrides (visitor_id, listing_id, changes) values (${MAYA}, ${id}, ${stored}::jsonb)`);
    }
    const data = await load();
    expect(data.settings).toEqual({ k: 0.5 });
    expect(data.houses).toEqual({ P004: { price: 200_000 } });
  });
});

describe("visitors", () => {
  it("can't see or change each other's data", async () => {
    await settings({ changes: { k: 0.9 }, editedAt: T });
    await house("P001", { changes: { price: 100_000 }, editedAt: T });
    await save("P001");
    expect(await load(OTHER)).toMatchObject({ settings: {}, houses: {}, shortlist: [] });

    await settings({ changes: { k: 0.1 }, editedAt: T + 1 }, OTHER);
    await house("P001", { changes: {}, editedAt: T + 1 }, OTHER);
    await unsave("P001", OTHER);
    expect(await load(MAYA)).toMatchObject({
      settings: { k: 0.9 }, houses: { P001: { price: 100_000 } }, shortlist: ["P001"],
    });
  });

  it("ignores a visitor id in the body, the URL or a header", async () => {
    const response = await putSettings(new NextRequest(`http://localhost/api/settings?visitor_id=${OTHER}`, {
      method: "PUT",
      headers: { cookie: `visitor_id=${MAYA}`, "x-visitor-id": OTHER, visitor_id: OTHER },
      body: JSON.stringify({ changes: { k: 0.7 }, editedAt: T, visitorId: OTHER, visitor_id: OTHER }),
    }));
    expect(response.status).toBe(204);
    const rows = await db.select().from(visitorSettings);
    expect(rows.map((row) => row.visitorId)).toEqual([MAYA]);
  });

  it.each([null, "not-a-uuid", "' or 1=1 --"])("replaces a missing or invalid cookie: %s", async (cookie) => {
    const response = await settings({ changes: { k: 0.4 }, editedAt: T }, cookie);
    expect(response.status).toBe(204);
    const created = response.cookies.get("visitor_id");
    expect(created).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect((await load(created?.value)).settings).toEqual({ k: 0.4 });
  });

  it("leaves a valid cookie alone", async () => {
    const response = await settings({ changes: {}, editedAt: T });
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("resets", () => {
  it("one value goes when a save leaves it out", async () => {
    await house("P001", { changes: { price: 100_000, repairs: 5000 }, editedAt: T });
    await house("P001", { changes: { repairs: 5000 }, editedAt: T + 1 });
    expect((await load()).houses).toEqual({ P001: { repairs: 5000 } });
  });

  it("everything goes, and a late older save can't bring it back", async () => {
    await settings({ changes: { k: 0.9 }, editedAt: T });
    await house("P001", { changes: { price: 100_000 }, editedAt: T });
    await settings({ changes: {}, editedAt: T + 2 });
    await house("P001", { changes: {}, editedAt: T + 2 });
    expect(await load()).toMatchObject({ settings: {}, houses: {} });

    expect((await settings({ changes: { k: 0.8 }, editedAt: T + 1 })).status).toBe(204);
    expect((await house("P001", { changes: { price: 90_000 }, editedAt: T + 1 })).status).toBe(204);
    const data = await load();
    expect(data.settings).toEqual({});
    expect(data.houses).toEqual({});
  });
});

describe("order of saves", () => {
  it("ignores an older save, even by one millisecond, and still answers success", async () => {
    await settings({ changes: { k: 0.9 }, editedAt: T + 1 });
    await house("P001", { changes: { price: 200_000 }, editedAt: T + 1 });
    expect((await settings({ changes: { k: 0.1 }, editedAt: T })).status).toBe(204);
    expect((await house("P001", { changes: { price: 100_000 }, editedAt: T })).status).toBe(204);
    expect(await load()).toMatchObject({ settings: { k: 0.9 }, houses: { P001: { price: 200_000 } } });
  });

  it("keeps the newest of many saves sent at once", async () => {
    const order = [3, 9, 1, 7, 10, 2, 8, 4, 6, 5];
    await Promise.all(order.map((n) => settings({ changes: { k: n / 10 }, editedAt: T + n })));
    expect((await load()).settings).toEqual({ k: 1 });
  });

  it("a clock far ahead does not block later saves", async () => {
    const now = Date.now();
    vi.useFakeTimers({ toFake: ["Date"], now });
    await settings({ changes: { k: 0.2 }, editedAt: now + 1e10 });
    const [row] = await db.select().from(visitorSettings).where(eq(visitorSettings.visitorId, MAYA));
    expect(row.updatedAt.getTime()).toBe(now);

    vi.setSystemTime(now + 1);
    await settings({ changes: { k: 0.3 }, editedAt: now + 1 });
    expect((await load()).settings).toEqual({ k: 0.3 });
  });
});

describe("shortlist", () => {
  it("is oldest first, and saving twice keeps the place", async () => {
    for (const id of ["P003", "P001", "P002", "P003"]) await save(id);
    expect((await load()).shortlist).toEqual(["P003", "P001", "P002"]);
  });

  it("removes a house, and removing it again is fine", async () => {
    await save("P001");
    expect((await unsave("P001")).status).toBe(204);
    expect((await unsave("P001")).status).toBe(204);
    expect((await load()).shortlist).toEqual([]);
  });
});

describe("bad input", () => {
  const badSettings: [string, unknown][] = [
    ["unknown key", { changes: { hacked: 1 }, editedAt: T }],
    ["a house key", { changes: { price: 100_000 }, editedAt: T }],
    ["a __proto__ key", '{"changes":{"__proto__":{"k":1}},"editedAt":1800000000000}'],
    ["above the maximum", { changes: { k: 1.01 }, editedAt: T }],
    ["below the minimum", { changes: { flipTarget: 0 }, editedAt: T }],
    ["text", { changes: { k: "0.5" }, editedAt: T }],
    ["null, which is what NaN becomes in JSON", { changes: { k: NaN }, editedAt: T }],
    ["a bare NaN", `{"changes":{"k":NaN},"editedAt":${T}}`],
    ["infinity", `{"changes":{"k":1e999},"editedAt":${T}}`],
    ["no changes", { editedAt: T }],
    ["no time", { changes: {} }],
    ["a time in seconds", { changes: {}, editedAt: T / 1000 }],
    ["a time with a fraction", { changes: {}, editedAt: T + 0.5 }],
    ["a time as text", { changes: {}, editedAt: String(T) }],
    ["broken JSON", "{"],
    ["an empty body", ""],
    ["a list", []],
    ["null", "null"],
  ];

  it.each(badSettings)("400 for %s", async (_name, body) => {
    const response = await settings(body);
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error.length).toBeLessThan(60);
    expect(await db.select().from(visitorSettings)).toEqual([]);
  });

  it("checks house changes against the house limits", async () => {
    for (const changes of [{ price: 0 }, { price: 5_000_001 }, { repairs: -1 }, { flipTarget: 0.1 }, { "taxRate.TX": 0.01 }]) {
      expect((await house("P001", { changes, editedAt: T })).status).toBe(400);
    }
    expect((await house("P001", { changes: { price: 5_000_000 }, editedAt: T })).status).toBe(204);
  });

  it("404 for a house that does not exist", async () => {
    for (const id of ["P999", "", "P001\0"]) {
      expect((await house(id, { changes: { price: 100_000 }, editedAt: T })).status).toBe(404);
      expect((await save(id)).status).toBe(404);
      expect((await unsave(id)).status).toBe(404);
    }
    expect(await db.select().from(listingOverrides)).toEqual([]);
    expect(await db.select().from(shortlistItems)).toEqual([]);
  });

  it("413 for an oversized body", async () => {
    const response = await settings({ changes: {}, editedAt: T, padding: "x".repeat(20_000) });
    expect(response.status).toBe(413);
  });
});

it("never returns or logs database error text", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  state.getDb = () => { throw new Error("postgresql://user:secret@host/db is down"); };
  const response = await settings({ changes: {}, editedAt: T });
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ error: "Could not save. Please try again." });
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
});
