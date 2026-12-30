import { existsSync } from "node:fs";
import { getDb, type Db } from "./client";

/** The real reason behind a failure, without the connection string or any part of it. */
export function safeMessage(error: unknown, url = ""): string {
  if (!(error instanceof Error)) return "Unknown error";
  // Drizzle's own message is the whole query. The cause says what went wrong.
  let root: Error = error;
  while (root.cause instanceof Error) root = root.cause;
  const parsed = URL.canParse(url) ? new URL(url) : null;
  const secrets = [url, parsed?.password, decode(parsed?.password ?? ""), parsed?.hostname, parsed?.username];
  return secrets.reduce<string>((text, secret) => (secret ? text.replaceAll(secret, "[hidden]") : text), root.message);
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Runs one database script. Reads .env.local, prints the result, and exits non-zero on failure. */
export async function runDbScript(name: string, work: (db: Db) => Promise<string>): Promise<void> {
  try {
    if (existsSync(".env.local")) process.loadEnvFile(".env.local");
    console.log(`${name}: ${await work(getDb())}`);
  } catch (error) {
    console.error(`${name} failed: ${safeMessage(error, process.env.DATABASE_URL)}`);
    process.exitCode = 1;
  }
}
