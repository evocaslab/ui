import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

import { highlightPlugin } from "./demo/highlight";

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
    include: ["tests/**/*.test.ts"],
    // Vuetify ships CSS imports that Node cannot load: let Vite process the package.
    server: { deps: { inline: ["vuetify"] } },
  },
});
