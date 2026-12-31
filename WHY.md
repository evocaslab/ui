# Why @evocaslab/ui exists

`@evocaslab/ui` ships one shared set of Vue 3 screen parts (app shell, navigation, dialogs, forms, fields, lists and
tables, page templates, theme and locale helpers, and a framework-free static HTML layer) for teams building EvocasLab
web and desktop apps, or other Vue 3 apps, that need those parts to work with or without Vuetify from one pinned source
package. For a Vue 3 component library with dialogs, forms, tables, navigation and theming, existing tools already do
the job: Vuetify, Nuxt UI, PrimeVue, shadcn-vue, Quasar and Element Plus.

## When not to use it

- Material Design Vue 3 app: use **Vuetify**.
- Vue 3 or Nuxt app using Tailwind CSS: use **Nuxt UI**, or **shadcn-vue** if you want the component code in your own
  repository.
- Custom design system on unstyled primitives: use **Reka UI** directly instead of overriding this package's `--ui-*`
  tokens and CSS.
- Data-heavy grids and trees: use **PrimeVue**, after checking its license (see the table).
- One Vue codebase for web, desktop and mobile: use **Quasar Framework**.
- Standalone component kit with translations: use **Element Plus**.
- Prebuilt `dist/` package, server-side rendering (SSR) guarantees, or a stable v1+ API: `@evocaslab/ui` is `v0.x`
  beta, ships raw `.vue`/TypeScript sources for the consumer's Vite build, and does not verify SSR beyond `useId`.

## Compared with

Checked on 2026-12-31.

| Tool | What it does better | What it does not do of this job | Pick it instead when |
| --- | --- | --- | --- |
| [Vuetify](https://github.com/vuetifyjs/vuetify) | [Application layout system](https://vuetifyjs.com/en/features/application-layout/), [`v-data-table`](https://vuetifyjs.com/en/components/data-tables/basics/), [`v-command-palette`](https://vuetifyjs.com/en/components/command-palettes/), [CSS cascade layers](https://vuetifyjs.com/en/styles/layers/), [light and dark themes](https://vuetifyjs.com/en/features/theme/), [locales and `vue-i18n`](https://vuetifyjs.com/en/features/internationalization/) (MIT). | A [component framework](https://github.com/vuetifyjs/vuetify) of its own, tagged Material Design. | the app is a Material Design app |
| [Nuxt UI](https://github.com/nuxt/ui) | [125+ accessible components](https://ui.nuxt.com/docs/getting-started) on Reka UI, in Nuxt and in [plain Vue + Vite](https://ui.nuxt.com/docs/getting-started/installation/vue) ([MIT](https://github.com/nuxt/ui)). | Its components are [Tailwind CSS components](https://ui.nuxt.com/docs/getting-started). | the app already uses Tailwind CSS or Nuxt |
| [PrimeVue](https://github.com/primefaces/primevue) | [`DataTable`](https://primevue.org/datatable/), [`Tree`](https://primevue.org/tree/) and an [unstyled mode](https://primevue.org/theming/unstyled/). | Its MIT repository [gets security fixes only](https://github.com/primefaces/primevue); PrimeVue 5 and later are under the [PrimeUI license](https://primeui.dev/nextchapter). | you need its grids and trees and its license terms fit |
| [shadcn-vue](https://github.com/unovue/shadcn-vue) | [Hands you the component code](https://www.shadcn-vue.com/docs/introduction), with a [sidebar](https://www.shadcn-vue.com/docs/components/sidebar) and a [TanStack Table guide](https://www.shadcn-vue.com/docs/components/data-table) ([MIT](https://github.com/unovue/shadcn-vue)). | Calls itself [not a component library](https://www.shadcn-vue.com/docs/introduction); setup [adds Tailwind CSS](https://www.shadcn-vue.com/docs/installation/vite). | you want to own and edit the component code |
| [Reka UI](https://reka-ui.com/docs/overview/introduction) | [Accessible, WAI-ARIA-aligned Vue components](https://reka-ui.com/docs/overview/introduction) for your own design system. | Its components [come unstyled](https://reka-ui.com/docs/overview/introduction). | you bring your own styles and need only behaviour |
| [Quasar](https://github.com/quasarframework/quasar) | One codebase for [SPA, PWA, Electron and Capacitor](https://quasar.dev/introduction-to-quasar/), with its own [layout](https://quasar.dev/layout/layout/) and [language packs](https://quasar.dev/options/quasar-language-packs/) ([MIT](https://quasar.dev/introduction-to-quasar/)). | A [framework with its own CLI](https://quasar.dev/introduction-to-quasar/), more than a component set. | one codebase must also build mobile apps |
| [Element Plus](https://github.com/element-plus/element-plus) | [Vue 3, TypeScript, translations](https://github.com/element-plus/element-plus) (MIT), [locale settings](https://element-plus.org/en-US/guide/i18n) and [CSS-variable dark mode](https://element-plus.org/en-US/guide/dark-mode). | A [UI library of its own](https://github.com/element-plus/element-plus). | you want a ready standalone kit with translations |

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

- Vuetify: <https://github.com/vuetifyjs/vuetify>, <https://vuetifyjs.com/en/features/application-layout/>,
  <https://vuetifyjs.com/en/components/data-tables/basics/>, <https://vuetifyjs.com/en/components/command-palettes/>,
  <https://vuetifyjs.com/en/styles/layers/>, <https://vuetifyjs.com/en/features/theme/>,
  <https://vuetifyjs.com/en/features/internationalization/>
- Nuxt UI: <https://github.com/nuxt/ui>, <https://ui.nuxt.com/docs/getting-started>,
  <https://ui.nuxt.com/docs/getting-started/installation/vue>
- PrimeVue: <https://github.com/primefaces/primevue>, <https://primeui.dev/nextchapter>,
  <https://primevue.org/datatable/>, <https://primevue.org/tree/>, <https://primevue.org/theming/unstyled/>
- shadcn-vue: <https://github.com/unovue/shadcn-vue>, <https://www.shadcn-vue.com/docs/introduction>,
  <https://www.shadcn-vue.com/docs/installation/vite>, <https://www.shadcn-vue.com/docs/components/sidebar>,
  <https://www.shadcn-vue.com/docs/components/data-table>
- Reka UI: <https://reka-ui.com/docs/overview/introduction>
- Quasar Framework: <https://github.com/quasarframework/quasar>, <https://quasar.dev/introduction-to-quasar/>,
  <https://quasar.dev/layout/layout/>, <https://quasar.dev/options/quasar-language-packs/>
- Element Plus: <https://github.com/element-plus/element-plus>, <https://element-plus.org/en-US/guide/i18n>,
  <https://element-plus.org/en-US/guide/dark-mode>
