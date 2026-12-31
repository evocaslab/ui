# Why @evocaslab/ui exists

`@evocaslab/ui` ships one shared set of Vue 3 screen parts—app shell, navigation, dialogs, forms, fields, lists and
tables, page templates, theme and locale helpers, and a framework-free static HTML layer—for teams building EvocasLab
web and desktop apps (or other Vue 3 apps) that need those parts to work either with or without Vuetify from a single
pinned source package. For the core job of an accessible Vue 3 component library with dialogs, forms, tables,
navigation, theming, and responsive layouts, existing tools already do the whole job: Vuetify, Nuxt UI, PrimeVue,
shadcn-vue, Quasar, and Element Plus all cover it.

## When not to use it

- Standard Material Design Vue 3 app: use **Vuetify**, which provides the layout shell, data tables, command palette,
  CSS Cascade Layers, and built-in locales under MIT.
- Vue 3 or Nuxt app using Tailwind CSS: use **Nuxt UI** (MIT, built on Reka UI and Tailwind CSS), or **shadcn-vue** if
  you want to copy editable component source files into your own repository.
- Custom design system built on unstyled WAI-ARIA primitives: use **Reka UI** directly instead of overriding this
  package's `--ui-*` tokens and CSS.
- Data-heavy enterprise grids, trees, and rich inputs: use **PrimeVue** (Styled or Unstyled Mode with Pass Through
  props; check whether the PrimeUI License on v5+ or MIT on v4 fits your organization).
- One Vue codebase targeting web (SPA/PWA), Electron desktop, and Capacitor mobile: use **Quasar Framework**.
- Standalone Vue 3 + TypeScript admin catalog with built-in localization: use **Element Plus**.
- Prebuilt `dist/` npm package, server-side rendering (SSR) guarantees, or a stable v1+ API: `@evocaslab/ui` is `v0.x`
  beta, ships raw `.vue`/TypeScript sources for the consumer's Vite build, and does not verify SSR beyond `useId`.

## Compared with

| Tool | What it does better | What it does not do of this job |
| --- | --- | --- |
| [Vuetify](https://vuetifyjs.com/) | Material Design component catalog, `v-app`/`v-app-bar`/`v-navigation-drawer`/`v-main` layout system, `v-data-table`, `v-command-palette`, CSS Cascade Layers (`@layer`), light/dark theming, and built-in locales with `vue-i18n` integration (MIT). | Cannot run without Vuetify itself; tied to Material Design; does not ship a framework-free static HTML layer or URL-backed list, page-template, and Tauri-bridge helpers. |
| [Nuxt UI](https://ui.nuxt.com/) | 125+ MIT components built on Reka UI (WAI-ARIA primitives) and Tailwind CSS + Tailwind Variants; works in both Nuxt and standalone Vue + Vite apps via `@nuxt/ui/vite` and `<UApp>`. | Requires Tailwind CSS and its Vite/Vue plugin; does not integrate with Vuetify as an optional peer or ship framework-free static HTML parts. |
| [PrimeVue](https://primevue.org/) | Broad Vue component suite including `DataTable` and `Tree`, plus Unstyled Mode with Pass Through (`pt`) props for custom CSS or Tailwind. | Does not work as a Vuetify peer layer or ship raw source-only `.vue` files and framework-free static HTML twins. |
| [shadcn-vue](https://shadcn-vue.com/) | Copies editable `.vue`/TypeScript source (on Reka UI and Tailwind CSS) into your repo via CLI, with collapsible `Sidebar` blocks and TanStack Table data-table recipes (MIT). | Copied files are maintained per app rather than upgraded through one pinned package; requires Tailwind CSS and does not wrap Vuetify. |
| [Reka UI](https://reka-ui.com/) | Unstyled, WAI-ARIA compliant Vue 3 primitives (dialogs, menus, comboboxes, tabs, accordions, collapsibles, toasts, trees) with keyboard and focus handling and zero styling lock-in. | Ships no styles, app shell, page templates, list engine, or framework-free static HTML layer by design. |
| [Quasar](https://quasar.dev/) | One Vue codebase for SPA, PWA, Electron desktop, and Capacitor mobile, with `QLayout` (`QHeader`, `QDrawer`, `QPageContainer`) and built-in component localization plus `vue-i18n` integration (MIT). | Full application framework rather than an optional layer alongside Vuetify; does not ship raw source-only `.vue` files or framework-free static HTML parts. |
| [Element Plus](https://element-plus.org/) | Vue 3 + TypeScript component library with CSS-variable dark mode (`html.dark`) and built-in localization via `<el-config-provider>` (MIT). | Standalone component kit; does not work alongside Vuetify as an optional peer, and does not ship URL-backed list/page-template helpers or a static HTML layer. |

Checked on 2026-12-31.

## What stays out

- **Domain models, API clients, app stores, and routes** — components take data and emit events; apps own fetching,
  stores, domain validation rules, and `vue-router` route tables ([docs/boundaries.md](docs/boundaries.md)).
- **Full i18n pipelines and app copy** — the library provides default English texts (plus Ukrainian sets for shell,
  page, and list text and a small key-checked helper) and lets apps override them via props or `provide`, leaving full
  localization to the app or `vue-i18n`.
- **Base UI frameworks, CSS utility frameworks, and icon fonts** — `vue`, `vuetify`, `vue-router`, and `leaflet` remain
  peer dependencies; apps supply their own icon fonts or Brandforge token kits.
- **Map engines and heavy charting libraries** — `@evocaslab/ui/map` wraps optional peer `leaflet` over the app's own
  tile server, and `@evocaslab/ui/chart/core` emits simple SVG plus table HTML; use a dedicated charting library for
  interactive canvas or WebGL plots.
- **SSR and multi-platform build toolchains** — packaging for Electron, Capacitor, or SSR belongs to Quasar, Nuxt, or
  Tauri; this package only adds browser-side Vue SFCs and a thin Tauri/browser bridge (`createBackendCall`,
  `useFileDrop`).
- **Single-app widgets** — a screen part needed by only one app stays in that app until a second app needs it.

## Sources

- Vuetify: <https://vuetifyjs.com/> · <https://github.com/vuetifyjs/vuetify>
- Nuxt UI: <https://ui.nuxt.com/> · <https://github.com/nuxt/ui>
- PrimeVue: <https://primevue.org/> · <https://github.com/primefaces/primevue> · <https://www.npmjs.com/package/primevue>
- shadcn-vue: <https://shadcn-vue.com/> · <https://github.com/unovue/shadcn-vue>
- Reka UI: <https://reka-ui.com/> · <https://github.com/unovue/reka-ui>
- Quasar Framework: <https://quasar.dev/> · <https://github.com/quasarframework/quasar>
- Element Plus: <https://element-plus.org/> · <https://github.com/element-plus/element-plus>
