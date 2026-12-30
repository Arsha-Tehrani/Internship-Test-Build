import { cookies } from "next/headers";
import { getDb } from "@/db/client";
import type { LoadAppData } from "./contract";
import { loadListings, loadVisitor } from "./queries";
import { validVisitorId, VISITOR_COOKIE } from "./visitor";

export const loadAppData: LoadAppData = async () => {
  // Before the database, so the build learns this is per visitor and never tries to connect.
  const visitorId = validVisitorId((await cookies()).get(VISITOR_COOKIE)?.value);
  const db = getDb();
  const [listings, visitor] = await Promise.all([
    loadListings(db),
    visitorId ? loadVisitor(db, visitorId) : { settings: {}, houses: {}, shortlist: [] },
  ]);
  return { listings, ...visitor };
};
