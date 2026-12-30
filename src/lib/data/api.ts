import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { getDb, type Db } from "@/db/client";
import { listingExists } from "./queries";
import { newVisitorId, validVisitorId, visitorCookie, VISITOR_COOKIE } from "./visitor";

// Every value on the Settings page together is about 1 KB.
const MAX_BODY_BYTES = 10_000;

/** A problem the caller can be told about. */
class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** Runs one save for the visitor in the cookie and turns any failure into a short plain message. */
export async function handleWrite(
  request: NextRequest,
  work: (db: Db, visitorId: string) => Promise<void>,
): Promise<NextResponse> {
  const existingId = validVisitorId(request.cookies.get(VISITOR_COOKIE)?.value);
  const visitorId = existingId ?? newVisitorId();
  let response: NextResponse;
  try {
    await work(getDb(), visitorId);
    response = new NextResponse(null, { status: 204 });
  } catch (error) {
    response = errorResponse(error);
  }
  if (!existingId) response.cookies.set(visitorCookie(visitorId, request.headers.get("host")));
  return response;
}

function errorResponse(error: unknown): NextResponse {
  if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
  // Name only: a database error message can include connection details.
  console.error("Save failed:", error instanceof Error ? error.name : "unknown error");
  return NextResponse.json({ error: "Could not save. Please try again." }, { status: 500 });
}

/** Reads the changes and the time of the edit, or throws a 400. */
export async function readSave<T extends { editedAt: number }>(request: NextRequest, schema: z.ZodType<T>) {
  const result = schema.safeParse(parseJson(await readText(request)));
  if (!result.success) {
    const where = result.error.issues[0]?.path.join(".") || "body";
    throw new RequestError(400, `Invalid value: ${where}`);
  }
  // A clock that runs ahead must not block the saves that come after it.
  return { ...result.data, editedAt: new Date(Math.min(result.data.editedAt, Date.now())) };
}

export async function requireListing(db: Db, listingId: string): Promise<void> {
  if (!(await listingExists(db, listingId))) throw new RequestError(404, "House not found");
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new RequestError(400, "Body is not valid JSON");
  }
}

/** Counts bytes while reading, because the Content-Length header can be missing or wrong. */
async function readText(request: NextRequest): Promise<string> {
  if (!request.body) return "";
  const decoder = new TextDecoder();
  const reader = request.body.getReader();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new RequestError(413, "Body is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
}
