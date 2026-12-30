import { pathToFileURL } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { APP_PORT, DB_PORT, DOWN_PORT, GAPS_PORT, SAMPLES_PORT } from "./e2e/support/ports";

/** One copy of the app. local-db.ts looks at the database name to decide what to answer. */
const app = (port: number, database: string) => ({
  command: `npx next start --port ${port}`,
  // The outage copy shows an error page on every address, so wait for a plain file instead.
  url: `http://localhost:${port}/favicon.ico`,
  env: {
    DATABASE_URL: `postgresql://test:test@db.local-db.test/${database}`,
    LOCAL_DB_PORT: String(DB_PORT),
    NODE_OPTIONS: `--import=${pathToFileURL("e2e/support/use-local-db.mjs")}`,
  },
  reuseExistingServer: false,
});

/**
 * Runs against a production build. Run `npm run build` first.
 * Uses a local stand-in for Neon. playwright.neon.config.ts runs the same tests on the real one.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // More than this starves the app server on a 16-core machine, and tests time out for no real reason.
  workers: 6,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${APP_PORT}`, screenshot: "only-on-failure" },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "android", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "npx tsx e2e/support/local-db.ts",
      url: `http://127.0.0.1:${DB_PORT}`,
      env: { LOCAL_DB_PORT: String(DB_PORT) },
      reuseExistingServer: false,
    },
    app(APP_PORT, "normal"),
    app(GAPS_PORT, "gaps"),
    app(DOWN_PORT, "down"),
    app(SAMPLES_PORT, "samples"),
  ],
});
