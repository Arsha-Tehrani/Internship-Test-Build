import { defineConfig } from "@playwright/test";
import base from "./playwright.neon.config";

process.env.E2E_LIVE = "1";

/** The same tests against the deployed site. It cleans up after itself like the Neon run does. */
export default defineConfig({
  ...base,
  // Gentler than a local run, so the host doesn't take it for an attack.
  workers: 4,
  use: { ...base.use, baseURL: process.env.LIVE_URL ?? "https://internshipbuild.vercel.app" },
  webServer: undefined,
});
