import { neon } from "@neondatabase/serverless";
import { forgetVisitors, rememberedVisitors } from "./neon-visitors";

/** Deletes what the test visitors saved. The houses and every other visitor stay as they are. */
export default async function cleanNeon() {
  const ids = rememberedVisitors();
  if (ids.length === 0) return;
  process.loadEnvFile(".env.local");
  const sql = neon(process.env.DATABASE_URL ?? "");
  const deleted = await sql.transaction([
    sql`delete from visitor_settings where visitor_id = any(${ids}::uuid[]) returning 1`,
    sql`delete from listing_overrides where visitor_id = any(${ids}::uuid[]) returning 1`,
    sql`delete from shortlist_items where visitor_id = any(${ids}::uuid[]) returning 1`,
  ]);
  forgetVisitors();
  console.log(`Neon: removed ${deleted.flat().length} rows saved by ${ids.length} test visitors.`);
}
