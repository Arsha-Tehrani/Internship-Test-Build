import { createServer } from "node:http";
import { createTestDb } from "@/db/test-db";
import { seedListings } from "@/db/seed";
import { parseSeed } from "@/lib/seed-data";
import properties from "../../data/properties.json";

/**
 * A stand-in for Neon, so browser tests need no credentials and never touch the real database.
 * It answers the same HTTP calls the Neon driver makes, from a Postgres running in this process.
 * The app is the normal production build and does not know the difference.
 */
async function main() {
  const db = await createTestDb();
  await seedListings(db, parseSeed(properties));
  const pg = db.$client;
  // Neon sends every value back as text and lets the driver convert it.
  const asText = Object.fromEntries(Object.keys(pg.parsers).map((type) => [type, (value: string) => value]));

  createServer(async (request, response) => {
    if (request.method !== "POST") return response.end("ready");
    let body = "";
    for await (const chunk of request) body += chunk;
    try {
      const { query, params } = JSON.parse(body) as { query: string; params: unknown[] };
      const rowMode = request.headers["neon-array-mode"] === "true" ? "array" : "object";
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
