# Entry points and where it runs

Moved out of the README. The install line is in the [README](../README.md#install).

## Entry points

One package, separate `exports` entries; each is imported alone and pulls nothing outside its column
(`tests/entryPoints.test.ts`, which also holds a size budget per entry in `tests/entryBudgets.json`).

| Entry | Holds | Depends on |
| --- | --- | --- |
| `@evocaslab/ui` | the Vue components and composables | `vue` (peer), `vuetify` and `vue-router` (optional peers) |
| `@evocaslab/ui/pages` | `UiPageHeader`, `UiPageBlock`, `UiPageReading`, `UiPageDashboard`, `UiPageDetail` and their texts, for an app without Vuetify or vue-router | `vue` (peer) |
| `@evocaslab/ui/activity` | the activity log, status bar, tabs, about panel, toasts, error snack, copy button, buttons (`UiActionButton`, `UiIconButton`), fields (`UiTextField`, `UiPasswordField`, `UiSelectField`, `UiCheckboxField`, `UiNumberField`, `UiDateField`, `UiTimeField`) and their texts, for a desktop app or a plain Vue page; all are root exports too | `vue` (peer) |
| `@evocaslab/ui/report` | the parts of a read-only report page (about panel, data table, summary chips, stale-tab notice, theme switch and `useTheme`), without the styles of the other parts; all are root exports too | `vue` (peer) |
| `@evocaslab/ui/vite`, `/vite/client` | build-time helpers for `vite.config.ts` (brand kit plugin, build info) and the types of the virtual modules they make | Node, the app's Vite |
| `@evocaslab/ui/chart` | `UiChart.vue` (inside `UiChartFrame`) | the root's peers, chart core |
| `@evocaslab/ui/template` | the template language: `parse`, `render`, `check`, `layOut` and `insertionFor` ([cases](../src/template/cases.json)) | nothing (no Vue, no DOM) |
| `@evocaslab/ui/layouts` | `UiSplit` (two panes side by side only when both fit) and `useRoom` (the width of a box) | `vue` |
| `@evocaslab/ui/map` | `UiMap` and `UiPointPicker` over the app's own raster tiles ([choice of library](design/map-picker.md)) | the root's peers, `leaflet` (optional peer; `@types/leaflet` to type-check) |
| `@evocaslab/ui/testing`, `/testing/plain-elements`, `/testing/page-walk` | helpers for an app's tests: locale parity, brand contrast, dialog stand-ins; the plain-element report and the page walk for Playwright (plain JavaScript) | the root's locale helpers; `plain-elements` and `page-walk` nothing |
| `@evocaslab/ui/lint` | ESLint rules that keep an app's own files on the shared look, with repairs ([look-lint.md](look-lint.md)) | nothing (the app's ESLint and Vue parser run it) |
| `@evocaslab/ui/chart/core` | pure chart renderer: spec and rows in, SVG and table HTML out | nothing (no Vue, no DOM) |
| `@evocaslab/ui/static/ui.css`, `/static/ui.js`, `/static/manifest.json` | the framework-free static layer | nothing |
| `@evocaslab/ui/static/chart.js`, `/static/chart.css` | `<ui-chart>`: a server-drawn chart made interactive, no framework; time-range buttons, hidden text table, bar click lists a period | nothing |
| `@evocaslab/ui/static/tokens.css`, `/static/parts.css`, `/static/parts.js` | framework-free design tokens, `.ui-card`, `<ui-badge>` with tooltip, `<ui-chips>` filter chips | nothing |
| `@evocaslab/ui/static/prefs.js`, `/static/prefs.css` | `<ui-display>`: clock (24 h by default), density and motion for generated pages, also from `file://` | nothing |
| `@evocaslab/ui/static/pages.css`, `/static/site.css` | the look of the page templates, and the site frame, button and loading bars for a page without Vue ([static-layer.md](static-layer.md#pagescss-and-sitecss)) | `static/tokens.css`, `static/parts.css` |
| `@evocaslab/ui/static/layout.css`, `/static/code.css` | the docs sites' page layout and code blocks ([static-layer.md](static-layer.md#layoutcss)) | nothing |
| `@evocaslab/ui/static/appearance.js`, `/static/appearance.css`, `/static/appearance-presets.js` | `<ui-appearance>`: mode, contrast, font size, reduced motion and colour presets for a static page ([static-layer.md](static-layer.md#ui-appearance)) | nothing |
| `@evocaslab/ui/static/theme-init.js`, `/theme-panel-init.js` | the first-paint theme script as a file, for a page that forbids inline scripts (one file, two names) | nothing |
| `@evocaslab/ui/static/diagram.js`, `/static/diagram.css` | `<ui-diagram>`: controls, lit path and tooltips over a diagram ([diagram.md](diagram.md)) | nothing |
| `@evocaslab/ui/static/language-picker.js`, `/static/language-picker.css` | the framework-free language picker ([static-language-picker.md](static-language-picker.md)) | nothing |
| `@evocaslab/ui/static/flags` | decorative flags as SVG strings, for a generator that inlines them (TypeScript) | nothing (no Vue) |
| `@evocaslab/ui/focus.css` | the shared focus ring | nothing |
| `@evocaslab/ui/motion.css`, `/spacing.css`, `/actions.css`, `/scrollbar.css` | motion tokens, the spacing scale, the action and icon buttons and drag handle, and the shared scrollbar | nothing (`actions.css` imports `motion.css`) |
| `@evocaslab/ui/tokens.css`, `/tokens.json` | generated `--ui-*` design tokens (OKLCH colour scales and the roles over them, light and dark, fonts, radii, shadows, focus) and the same as W3C DTCG JSON; one source, `just release-tokens` regenerates both and `static/tokens.css` | nothing |
| `@evocaslab/ui/brand.css` | the app's Brandforge kit on the `--ui-*` tokens: colours and fonts, light and dark ([Your brand](usage.md#your-brand-a-brandforge-kit)) | the app's `brand/generated/tokens.css` |
| `@evocaslab/ui/layers.css` | the order of the cascade layers, with `app-base` for the app's element rules; imported first ([global CSS](global-css.md)) | nothing |
| `@evocaslab/ui/vuetify.css` | the Vuetify theme on the `--ui-*` variables, light and dark ([Under Vuetify](usage.md#under-vuetify-one-import)) | a Vuetify app |
| `@evocaslab/ui/base.css` | reset, typography, focus ring, forced colours and print rules; imports the tokens itself | tokens |
| `@evocaslab/ui/look.css` | the text sizes and gaps of every app: heading sizes by level, no heading or paragraph margins, `ui-text-*`, `ui-titled`, `ui-fields`, `ui-sections` ([demo](https://docs.evocaslab.com/ui/#/text-rules)) | nothing |
| `@evocaslab/ui/package.json` | the package manifest, for a tool that reads the version | nothing |

## Where it runs

The components are Vue 3 SFCs compiled by the consumer's Vite: anything that runs a Vite + Vue 3 build can use them.
No CDN or network is needed at run time, but the consumer bundles its own fonts and icons (`@mdi/font` in the demo).

| Place | Constraints | Example or test |
| --- | --- | --- |
| Web pages and apps (Vite + Vue 3) | Pin a tag (README, Install); `vue` and `vuetify` are the app's single copies. | The demo and [docs site](https://docs.evocaslab.com/ui/) |
| Tauri 2 desktop GUI | WebKitGTK (Linux), WebView2 (Windows), WKWebView (macOS): no CDN, fonts bundled; the backend is the shell's `invoke`. | `createBackendCall` and `useFileDrop` ([Desktop app pieces](usage.md#desktop-app-pieces-tauri-or-browser)), `tests/appPieces.test.ts` |
| Offline single-file HTML (reports, generated sites) | No Vue at all: the framework-free language picker, its CSS and JS inlined, under 2 KB of script. | [static-language-picker.md](static-language-picker.md), `tests/staticLanguagePicker.test.ts` |
| Offline single-file HTML with Vue components | One inlined bundle (a single-file Vite plugin); fonts and icons as data URLs. | Not tried yet |
| WXT browser extensions (MV3) | The extension CSP forbids remote code and `eval`: SFCs are precompiled, so the runtime-only Vue build is enough; popups are narrow. | Not tried yet |
| Tauri mobile or Capacitor | A phone-width layout and 44 px targets are tested; no device run yet. | `e2e/phone-width.spec.ts`; a device: not tried yet |
| VitePress docs sites | Server rendering: `useId` ids are SSR-safe, the rest of the browser access is not checked under SSR. | Not tried yet |
| Embeddable widgets (custom elements) | Component CSS is imported into the document, so a shadow root does not get it. | Not tried yet |
| Electron | The Chromium renderer, as in a web app. | Not tried yet |
