# Why @evocaslab/ui exists

`@evocaslab/ui` ships one shared set of Vue 3 screen parts (app shell, navigation, dialogs, forms, fields, lists and
tables, page templates, theme and locale helpers, and a framework-free static HTML layer) for teams building EvocasLab
web and desktop apps, or other Vue 3 apps, that need those parts to work with or without Vuetify from one pinned source
package. For a Vue 3 component library with dialogs, forms, tables, navigation and theming, existing tools already do
the job: Vuetify, Nuxt UI, PrimeVue, shadcn-vue, Quasar and Element Plus.

## When not to use it

- Standard Material Design Vue 3 app: use **Vuetify**, which provides the layout shell, data tables, command palette,
  CSS Cascade Layers, and built-in locales under MIT.
- Vue 3 or Nuxt app using Tailwind CSS: use **Nuxt UI** (MIT, built on Reka UI and Tailwind CSS), or **shadcn-vue** if
  you want to copy editable component source files into your own repository.
- Custom design system built on unstyled WAI-ARIA primitives: use **Reka UI** directly instead of overriding this
  package's `--ui-*` tokens and CSS.
- Data-heavy grids, trees and rich inputs: use **PrimeVue**. Its MIT repository now gets security fixes only, and new
  major versions (5 and later) are under the PrimeUI license, so check which fits your organization.
- One Vue codebase targeting web (SPA/PWA), Electron desktop, and Capacitor mobile: use **Quasar Framework**.
- Standalone Vue 3 + TypeScript component kit with many built-in locales: use **Element Plus**.
- Prebuilt `dist/` package, server-side rendering (SSR) guarantees, or a stable v1+ API: `@evocaslab/ui` is `v0.x`
  beta, ships raw `.vue`/TypeScript sources for the consumer's Vite build, and does not verify SSR beyond `useId`.

## Compared with

Checked on 2026-12-31.

| Tool | What it does better | What it does not do of this job | Pick it instead when |
| --- | --- | --- | --- |
| [Vuetify](https://vuetifyjs.com/) | Material Design component catalog, app layout system, `v-data-table`, `v-command-palette`, CSS Cascade Layers, light and dark themes, built-in locales with a `vue-i18n` adapter (MIT). | Needs Vuetify itself and follows Material Design. | the app is a Material Design app |
| [Nuxt UI](https://ui.nuxt.com/) | 125+ MIT components on Reka UI and Tailwind CSS; works in Nuxt and in plain Vue + Vite apps. | Requires Tailwind CSS; no Vuetify option. | the app already uses Tailwind CSS or Nuxt |
| [PrimeVue](https://github.com/primefaces/primevue) | Broad component suite including `DataTable` and `Tree`, with an unstyled mode. | The MIT repository gets security fixes only; development continues under the PrimeUI license. No Vuetify option. | you need its grids and trees and its license terms fit |
| [shadcn-vue](https://shadcn-vue.com/) | Copies editable component source (on Reka UI and Tailwind CSS) into your repo, with sidebar and TanStack Table data-table guides (MIT). | Copied files are maintained per app, not upgraded through one pinned package. | you want to own and edit the component code |
| [Reka UI](https://reka-ui.com/) | Unstyled, accessible Vue 3 primitives for your own design system. | Ships no styles, app shell or page templates. | you bring your own styles and need only behaviour |
| [Quasar](https://github.com/quasarframework/quasar) | One Vue codebase for SPA, PWA, Electron desktop and Capacitor mobile, with its own layout and language packs (MIT). | A full application framework, not an optional layer beside Vuetify. | one codebase must also build mobile apps |
| [Element Plus](https://element-plus.org/) | Vue 3 and TypeScript component library with CSS-variable dark mode and many built-in locales (MIT). | A standalone kit that does not build on Vuetify. | you want a ready standalone kit in many languages |

## What stays out

- **Domain models, API clients, app stores, and routes:** components take data and emit events; apps own fetching,
  stores, domain validation rules, and `vue-router` route tables ([docs/boundaries.md](docs/boundaries.md)).
- **Full i18n pipelines and app copy:** the library provides default English texts (plus Ukrainian sets for shell,
  password, page header and list text) and lets apps override them, leaving full localization to the app or `vue-i18n`.
- **Base UI frameworks, CSS utility frameworks, and icon fonts:** `vue`, `vuetify`, `vue-router` and `leaflet` are
  peer dependencies; apps supply their own icon fonts or Brandforge token kits.
- **Map engines and heavy charting libraries:** `@evocaslab/ui/map` wraps the optional peer `leaflet` over the app's
  own tile server, and `@evocaslab/ui/chart/core` emits an SVG string plus a data table; use a dedicated charting
  library for canvas or WebGL plots.
- **SSR and multi-platform build toolchains:** packaging for Electron, Capacitor or SSR belongs to tools such as
  Quasar, Nuxt or Tauri; this package adds Vue components and a thin Tauri/browser bridge (`createBackendCall`,
  `useFileDrop`).
- **Single-app widgets:** a screen part needed by only one app stays in that app until a second app needs it.

## Sources

- Vuetify: <https://vuetifyjs.com/> and <https://github.com/vuetifyjs/vuetify>
- Nuxt UI: <https://ui.nuxt.com/> and <https://github.com/nuxt/ui>
- PrimeVue: <https://github.com/primefaces/primevue> and <https://primeui.dev/nextchapter>
- shadcn-vue: <https://shadcn-vue.com/> and <https://github.com/unovue/shadcn-vue>
- Reka UI: <https://reka-ui.com/> and <https://github.com/unovue/reka-ui>
- Quasar Framework: <https://github.com/quasarframework/quasar>
- Element Plus: <https://element-plus.org/> and <https://github.com/element-plus/element-plus>
