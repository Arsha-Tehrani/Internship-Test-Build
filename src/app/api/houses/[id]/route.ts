import type { NextRequest } from "next/server";
import { handleWrite, readSave, requireListing } from "@/lib/data/api";
import { houseSave } from "@/lib/data/changes";
import { saveHouse } from "@/lib/data/queries";

export function PUT(request: NextRequest, { params }: RouteContext<"/api/houses/[id]">) {
  return handleWrite(request, async (db, visitorId) => {
    const { id } = await params;
    const { changes, editedAt } = await readSave(request, houseSave);
    await requireListing(db, id);
    await saveHouse(db, visitorId, id, changes, editedAt);
  });
}
