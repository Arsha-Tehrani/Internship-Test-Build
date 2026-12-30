import { NextResponse, type NextRequest } from "next/server";
import { newVisitorId, validVisitorId, visitorCookie, VISITOR_COOKIE } from "@/lib/data/visitor";

/** Gives a new visitor their id with the first page, so the first saves already share one. */
export function proxy(request: NextRequest) {
  if (validVisitorId(request.cookies.get(VISITOR_COOKIE)?.value)) return NextResponse.next();

  const id = newVisitorId();
  // Also into this request's own cookies, so the page being rendered reads the same id.
  request.cookies.set(VISITOR_COOKIE, id);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(visitorCookie(id, request.headers.get("host")));
  return response;
}

export const config = {
  matcher: "/((?!api/|_next/|favicon.ico).*)",
};
