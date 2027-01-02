import vue from "@vitejs/plugin-vue";
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

import { themeInitScript } from "../src/theme/theme";
import { buildInfo } from "../src/vite";
import { highlightPlugin } from "./highlight";
import { THEME_KEY } from "./site";

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

// The remembered theme is set before the first paint, so a dark reader sees no light frame while the app loads: the
// library's `themeInitScript` as a plain (blocking, non-module) script in <head>. It is a file, not an inline script,
// so the public site's `script-src 'self'` allows it with no hash (scripts/docs/check_site.sh rejects inline scripts).
const themeInit = themeInitScript(THEME_KEY);
const themeInitPlugin: Plugin = {
  name: "ui-demo-theme-init",
  transformIndexHtml: () => [{ tag: "script", attrs: { src: "./theme-init.js" }, injectTo: "head" }],
  configureServer(server) {
    server.middlewares.use("/theme-init.js", (_request, response) => {
      response.setHeader("Content-Type", "text/javascript");
      response.end(themeInit);
    });
  },
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "theme-init.js", source: themeInit });
  },
};

// Build stamp (version from package.json, git sha, dirty flag): `__BUILD_*__` defines for the drawer footer and a
// `build.json` next to index.html. A Docker build without git passes UI_DEMO_BUILD_COMMIT / UI_DEMO_BUILD_DIRTY.
const stamp = buildInfo({
  name: "ui-demo-build-info",
  root: here(".."),
  envCommit: ["UI_DEMO_BUILD_COMMIT"],
  envDirty: ["UI_DEMO_BUILD_DIRTY"],
});

// The public docs site (`.github/workflows/pages.yml` sets UI_DEMO_SITE_URL=https://docs.evocaslab.com/ui/): GitHub
// Pages sends no headers, so the page carries its CSP as the first <meta> in <head>, plus the canonical URL and the
// referrer policy (HQ practices/web-site-privacy-and-headers.md, "GitHub Pages: meta-CSP exception"). Scripts, fonts
// and data come only from the site itself; style-src allows inline styles because Vuetify writes its theme into a
// runtime <style> element. Local builds and the dev server leave the page unchanged.
const siteUrl = process.env.UI_DEMO_SITE_URL ?? "";
const siteCsp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");
const siteHead: Plugin = {
  name: "ui-demo-site-head",
  apply: "build",
  transformIndexHtml: () =>
    siteUrl === ""
      ? []
      : [
          { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: siteCsp }, injectTo: "head-prepend" },
          { tag: "meta", attrs: { name: "referrer", content: "strict-origin-when-cross-origin" }, injectTo: "head" },
          { tag: "link", attrs: { rel: "canonical", href: siteUrl }, injectTo: "head" },
        ],
};

// `llms.txt` (what the library is, for agents) and `sitemap.xml` for the public site. The pages are hash routes, so the
// sitemap lists the one URL a crawler can fetch. Local builds and the dev server emit neither.
const siteFiles: Plugin = {
  name: "ui-demo-site-files",
  apply: "build",
  generateBundle() {
    if (siteUrl === "") return;
    const llms = [
      "# @evocaslab/ui",
      "",
      "> Shared Vue components and helpers for evocaslab apps: app shell, lists, forms and dialogs, with keyboard and",
      "> accessibility notes. Install by tag: pnpm add github:evocaslab/ui#vX.Y.Z",
      "",
      `- [Components and guides](${siteUrl})`,
      `- [Component catalog as JSON](${siteUrl}components.json): every component with purpose, props, emits, slots and`,
      "  composition hints (`useInsteadOf`, `neverCombineWith`); read it before writing a screen part",
      "- [Component catalog as text](https://github.com/evocaslab/ui/blob/main/docs/components.md)",
      "- [Design rules](https://github.com/evocaslab/ui/blob/main/DESIGN.md)",
      "- [Agent skill](https://github.com/evocaslab/ui/blob/main/skills/ui/SKILL.md)",
      "- [Source and changelog](https://github.com/evocaslab/ui)",
      "- [All evocaslab docs](https://docs.evocaslab.com/)",
      "",
    ].join("\n");
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}</loc></url>\n</urlset>\n`;
    this.emitFile({ type: "asset", fileName: "llms.txt", source: llms });
    this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap });
    this.emitFile({ type: "asset", fileName: "components.json", source: readFileSync(here("../docs/components.json"), "utf8") });
  },
};

// The demo imports the library as a consumer does ("@evocaslab/ui"), straight from the sources.
export default defineConfig({
  root: here("."),
  base: "./",
  plugins: [highlightPlugin(), vue(), stamp.plugin, siteHead, siteFiles, themeInitPlugin],
  // The `?data=worst|empty|one` switch (demo/data/index.ts) is a dev and test aid: the public site is built without it.
  define: { ...stamp.define, __DEMO_DATA_SWITCH__: JSON.stringify(siteUrl === "") },
  // The longer name first: an alias also matches the paths under it.
  resolve: { alias: { "@evocaslab/ui/layouts": here("../src/layouts/index.ts"), "@evocaslab/ui/map": here("../src/map/index.ts"), "@evocaslab/ui": here("../src/index.ts") } },
  // A worktree's node_modules may be a link into another checkout: let the dev server serve the real path
  // (the icon font is a file there), or Vite answers 403 and every icon is blank.
  server: { fs: { allow: [here(".."), realpathSync(here("../node_modules"))] } },
  // Pre-bundle every bare import up front: a dependency found while a page loads makes Vite re-optimize and reload
  // the page, and a test that was waiting for `.v-main` then times out (the phone-width flake).
  optimizeDeps: { include: ["vue", "vue-router", "vuetify", "vuetify/components", "vuetify/directives", "leaflet"] },
  build: {
    outDir: here("../dist-demo"),
    emptyOutDir: true,
    // vuetify-fields.html and app-styles.html are browser-test pages (e2e/vuetify-field-focus-ring.spec.ts,
    // e2e/app-styles.spec.ts): the public site leaves them out.
    rollupOptions: {
      input: siteUrl === "" ? [here("index.html"), here("vuetify-fields.html"), here("app-styles.html")] : [here("index.html")],
    },
  },
});
