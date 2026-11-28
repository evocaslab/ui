import { defineConfig } from "@playwright/test";

import base from "./playwright.config";

// The performance measure only (`just q-perf`): `*.perf.ts` files are outside the default `*.spec.ts` match, so the
// gate's `playwright test` never runs them. One worker, so nothing else competes for the CPU while frames are timed.
export default defineConfig({
  ...base,
  testMatch: "**/*.perf.ts",
  fullyParallel: false,
  workers: 1,
  reporter: [["line"]],
});
