import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch as doesProxyMatch } from "next/experimental/testing/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "./proxy";

const ID = "11111111-1111-4111-8111-111111111111";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const visit = (host: string, cookie?: string) =>
  proxy(new NextRequest(`http://${host}/`, { headers: { host, ...(cookie && { cookie }) } }));

afterEach(() => vi.unstubAllEnvs());

describe("visitor cookie", () => {
  it("gives a new visitor a lasting cookie that scripts can't read", () => {
    const cookie = visit("example.com").cookies.get("visitor_id");
    expect(cookie?.value).toMatch(UUID);
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 31_536_000 });
  });

  it("passes the same id to the page being rendered and keeps other cookies", () => {
    const response = visit("example.com", "theme=dark; visitor_id=junk");
    const id = response.cookies.get("visitor_id")?.value;
    // How Next.js hands changed request headers on to the page.
    expect(response.headers.get("x-middleware-request-cookie")).toBe(`theme=dark; visitor_id=${id}`);
  });

  it("keeps a valid id", () => {
    expect(visit("example.com", `visitor_id=${ID}`).headers.get("set-cookie")).toBeNull();
  });

  it("gives every new visitor a different id", () => {
    const ids = [1, 2, 3].map(() => visit("example.com").cookies.get("visitor_id")?.value);
    expect(new Set(ids).size).toBe(3);
  });

  it("is Secure in production except on this computer", () => {
    const secure = (host: string) => /; secure/i.test(visit(host).headers.get("set-cookie") ?? "");
    expect(secure("example.com")).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    expect(secure("example.com")).toBe(true);
    expect(secure("localhost.example.com")).toBe(true);
    expect(secure("localhost:3201")).toBe(false);
    expect(secure("127.0.0.1:3201")).toBe(false);
  });
});

it("runs on pages, not on the API or files", () => {
  const runs = (url: string) => doesProxyMatch({ config, nextConfig: {}, url });
  for (const url of ["/", "/house/P001", "/settings", "/shortlist"]) expect(runs(url)).toBe(true);
  for (const url of ["/api/settings", "/_next/static/a.js", "/favicon.ico"]) expect(runs(url)).toBe(false);
});
