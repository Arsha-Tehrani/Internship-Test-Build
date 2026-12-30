import type { NextRequest } from "next/server";
import { handleWrite, requireListing } from "@/lib/data/api";
import { addToShortlist, removeFromShortlist } from "@/lib/data/queries";

type Context = RouteContext<"/api/shortlist/[id]">;

export function PUT(request: NextRequest, { params }: Context) {
  return handleWrite(request, async (db, visitorId) => {
    const { id } = await params;
    await requireListing(db, id);
    await addToShortlist(db, visitorId, id);
  });
}

export function DELETE(request: NextRequest, { params }: Context) {
  return handleWrite(request, async (db, visitorId) => {
    const { id } = await params;
    await requireListing(db, id);
    await removeFromShortlist(db, visitorId, id);
  });
}
