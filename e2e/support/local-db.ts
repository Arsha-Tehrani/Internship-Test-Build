import { createServer } from "node:http";
import { createTestDb } from "@/db/test-db";
import { seedListings } from "@/db/seed";
import { parseSeed } from "@/lib/seed-data";
import properties from "../../data/properties.json";
import { samples } from "../../data/samples/load";

/** One value missing on each of three houses, a rent that is impossible on another, and a state that its ZIP code contradicts. */
const GAPS = `
  update listings set arv_estimate = null where id = 'P021';
  update listings set rent_estimate_monthly = null where id = 'P023';
  update listings set list_price = null where id = 'P004';
  update listings set rent_estimate_monthly = -900 where id = 'P011';
  update listings set state = 'NE' where id = 'P024';
`;

async function houses(rows: unknown = properties) {
  const db = await createTestDb();
  await seedListings(db, parseSeed(rows));
  return db.$client;
}

/**
 * A stand-in for Neon, so browser tests need no credentials and never touch the real database.
 * It answers the same HTTP calls the Neon driver makes, from a Postgres running in this process.
 * The app is the normal production build and does not know the difference.
 */
async function main() {
  const [normal, gaps, invented] = await Promise.all([houses(), houses(), houses(samples.flatMap((sample) => sample.houses))]);
  await gaps.exec(GAPS);
  // Neon sends every value back as text and lets the driver convert it.
  const asText = Object.fromEntries(Object.keys(normal.parsers).map((type) => [type, (value: string) => value]));

  createServer(async (request, response) => {
    if (request.method !== "POST") return response.end("ready");
    let body = "";
    for await (const chunk of request) body += chunk;
    try {
      const database = new URL(String(request.headers["neon-connection-string"])).pathname;
      if (database === "/down") throw new Error("the database is down");
      const { query, params } = JSON.parse(body) as { query: string; params: unknown[] };
      const rowMode = request.headers["neon-array-mode"] === "true" ? "array" : "object";
      const pg = database === "/gaps" ? gaps : database === "/samples" ? invented : normal;
      const { rows, fields, affectedRows } = await pg.query(query, params, { rowMode, parsers: asText });
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ command: "", rowCount: affectedRows ?? rows.length, rows, fields }));
    } catch (error) {
      response.statusCode = 400;
      response.end(JSON.stringify({ message: error instanceof Error ? error.message : "failed" }));
    }
  }).listen(Number(process.env.LOCAL_DB_PORT), "127.0.0.1");
}

void main();
