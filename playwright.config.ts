import { defineConfig } from "@playwright/test";

// Browser checks run against the visual demo (`just demo`), the one place the components render for real.
// The port keeps clear of a developer's demo on Vite's default and differs per checkout: it is derived from this
// folder's path (5200-5999), so gates in two worktrees can run together. `UI_E2E_PORT` overrides it; `--strictPort`
// still fails loudly on a real clash.
const pathHash = [...process.cwd()].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 800, 7);
const port = Number(process.env["UI_E2E_PORT"] ?? 5200 + pathHash);
process.env["UI_E2E_BASE_URL"] = `http://localhost:${String(port)}`;
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/warm-up.ts",
  fullyParallel: true,
  // The built demo is served (one bundle, not hundreds of module requests), so a host network change cannot abort a
  // module in flight and leave a page without `.v-main` (net::ERR_NETWORK_CHANGED).
  workers: 4,
  // One retry (HQ practices/testing.md): a spec that passes on it is reported "flaky" in the summary and goes into
  // docs/FLAKY_TESTS.md; two failures block.
  retries: 1,
  timeout: 60_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${String(port)}` },
  webServer: {
    command: `pnpm exec vite build --config demo/vite.config.ts && pnpm exec vite preview --config demo/vite.config.ts --port ${String(port)} --strictPort`,
    url: `http://localhost:${String(port)}/`,
    reuseExistingServer: false,
    stdout: "ignore",
    timeout: 240_000,
  },
});
