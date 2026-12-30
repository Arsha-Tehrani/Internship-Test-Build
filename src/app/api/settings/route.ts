import type { NextRequest } from "next/server";
import { handleWrite, readSave } from "@/lib/data/api";
import { settingsSave } from "@/lib/data/changes";
import { saveSettings } from "@/lib/data/queries";

export function PUT(request: NextRequest) {
  return handleWrite(request, async (db, visitorId) => {
    const { changes, editedAt } = await readSave(request, settingsSave);
    await saveSettings(db, visitorId, changes, editedAt);
  });
}
