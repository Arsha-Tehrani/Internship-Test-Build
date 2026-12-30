import { pathToFileURL } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3100);
const dbPort = Number(process.env.LOCAL_DB_PORT ?? port + 1000);

/** Set E2E_REAL_DB=1 to use the DATABASE_URL in .env.local instead of the local stand-in. */
const useRealDb = process.env.E2E_REAL_DB === "1";

const localDb = {
  command: "npx tsx e2e/support/local-db.ts",
  url: `http://127.0.0.1:${dbPort}`,
  env: { LOCAL_DB_PORT: String(dbPort) },
  reuseExistingServer: false,
};

const app = {
  command: `npx next start --port ${port}`,
  url: `http://localhost:${port}`,
  env: useRealDb
    ? undefined
    : {
        DATABASE_URL: "postgresql://test:test@db.local-db.test/test",
        LOCAL_DB_PORT: String(dbPort),
        NODE_OPTIONS: `--import=${pathToFileURL("e2e/support/use-local-db.mjs")}`,
      },
  reuseExistingServer: false,
};

/** Runs against a production build. Run `npm run build` first. */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // More than this starves the app server on a 16-core machine, and tests time out for no real reason.
  workers: 6,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${port}`, screenshot: "only-on-failure" },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "android", use: { ...devices["Pixel 7"] } },
  ],
  webServer: useRealDb ? app : [localDb, app],
});
