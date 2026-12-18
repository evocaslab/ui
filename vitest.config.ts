import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

import { highlightPlugin } from "./demo/highlight";

const tests = "tests/**/*.test.ts";
// Bundles with a real Vite build in a Node environment, which does not run inside a vm context.
const bundleTest = "tests/treeShaking.test.ts";

// In CI (4 CPUs) the `vmThreads` pool runs the suite more than twice as fast as `forks`, at about 6 GB of peak memory.
// On a many-CPU machine it is no faster and takes about 14 GB, so local runs stay on the default pool.
// `isolate: false` is not an option: some files then fail depending on the order they run in.
const ciProjects = [
  {
    extends: true as const,
    test: { name: "vm", pool: "vmThreads" as const, vmMemoryLimit: "512MB", include: [tests], exclude: [bundleTest] },
  },
  { extends: true as const, test: { name: "bundle", pool: "forks" as const, include: [bundleTest] } },
];

export default defineConfig({
  // The demo's `?highlight` imports (build-time Shiki) resolve in the tests as in the build.
  plugins: [highlightPlugin(), vue()],
  // The demo shell reads the build stamp that demo/vite.config.ts defines.
  define: { __BUILD_VERSION__: '"0.0.0-test"', __BUILD_COMMIT__: '"0000000"', __BUILD_DIRTY__: "false", __DEMO_DATA_SWITCH__: "true" },
  test: {
    environment: "jsdom",
    globals: true,
    // A test slower than this is marked with its time in the run output (the slowest-N rule, HQ continuous-improvement).
    slowTestThreshold: 300,
    // Vuetify ships CSS imports that Node cannot load: let Vite process the package.
    server: { deps: { inline: ["vuetify"] } },
    ...(process.env.CI ? { projects: ciProjects } : { include: [tests] }),
  },
});
