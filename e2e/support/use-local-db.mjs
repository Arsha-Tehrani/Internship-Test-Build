// Loaded before the app starts (see playwright.config.ts). Sends the Neon driver's calls to local-db.ts.
const realFetch = globalThis.fetch;

globalThis.fetch = (input, init) => {
  const url = typeof input === "string" || input instanceof URL ? new URL(input, "http://localhost") : new URL(input.url);
  return url.hostname.endsWith(".local-db.test") ? realFetch(`http://127.0.0.1:${process.env.LOCAL_DB_PORT}/`, init) : realFetch(input, init);
};
