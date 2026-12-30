import properties from "../data/properties.json";
import { runDbScript } from "@/db/script";
import { seedListings } from "@/db/seed";
import { parseSeed } from "@/lib/seed-data";

void runDbScript("Seed", async (db) => {
  const rows = parseSeed(properties);
  await seedListings(db, rows);
  return `${rows.length} listings added or updated. Visitor data was not touched.`;
});
