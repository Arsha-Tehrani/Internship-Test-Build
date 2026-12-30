import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
import { APP_PORT } from "./e2e/support/ports";

/** Tells the tests to write down each visitor they create, so the cleanup deletes those and nothing else. */
process.env.E2E_NEON = "1";

/** The same tests against the real database in .env.local. Run `npm run build` first. */
export default defineConfig({
  ...base,
  // These need a database that is broken on purpose, or full of invented houses.
  testIgnore: ["bad-data.spec.ts", "samples.spec.ts"],
  globalSetup: "./e2e/support/check-neon.ts",
  globalTeardown: "./e2e/support/clean-neon.ts",
  webServer: {
    command: `npx next start --port ${APP_PORT}`,
    url: `http://localhost:${APP_PORT}/favicon.ico`,
    reuseExistingServer: false,
  },
});
