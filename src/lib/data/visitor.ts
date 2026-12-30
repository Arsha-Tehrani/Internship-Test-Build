export const VISITOR_COOKIE = "visitor_id";

const ONE_YEAR = 60 * 60 * 24 * 365;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The id, or null when it is missing or not one we could have made. */
export function validVisitorId(value: string | undefined): string | null {
  return value && UUID_V4.test(value) ? value : null;
}

export function newVisitorId(): string {
  return crypto.randomUUID();
}

export function visitorCookie(id: string, host: string | null) {
  // WebKit refuses Secure cookies on http://localhost, where the browser tests run a production build.
  const hostname = (host ?? "").replace(/:\d+$/, "").toLowerCase();
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
  return {
    name: VISITOR_COOKIE,
    value: id,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: ONE_YEAR,
    secure: process.env.NODE_ENV === "production" && !isLocal,
  };
}
