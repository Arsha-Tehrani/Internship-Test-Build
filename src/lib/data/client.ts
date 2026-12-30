import type { DataClient } from "./contract";

async function send(method: "PUT" | "DELETE", path: string, body?: object): Promise<void> {
  const response = await fetch(path, {
    method,
    // Lets a save finish while the page is closing.
    keepalive: true,
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(`Save failed with status ${response.status}`);
}

export const dataClient: DataClient = {
  saveSettings: (changes, editedAt) => send("PUT", "/api/settings", { changes, editedAt }),
  saveHouse: (listingId, changes, editedAt) =>
    send("PUT", `/api/houses/${encodeURIComponent(listingId)}`, { changes, editedAt }),
  setShortlisted: (listingId, saved) =>
    send(saved ? "PUT" : "DELETE", `/api/shortlist/${encodeURIComponent(listingId)}`),
};
