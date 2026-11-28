# What the library owns, what apps own

Rule: [HQ service-boundaries](https://github.com/evocaslab/hq/blob/main/practices/service-boundaries.md). `ui` is one
package with one language: UI building blocks. Nothing here is split.

| `ui` owns | Apps own |
| --- | --- |
| Components, composables and app-shell logic exported from `src/index.ts` (dialogs, forms, lists, pages, nav, theme, locale) | Domain models, API clients, routes and which page shows what |
| Default English texts, overridable by props and `shellText` | Translations, wording of their own domain, the i18n setup |
| Accessibility, keyboard and focus behavior, the `--ui-*` look variables | Brand colors and layout choices (set through the variables) |
| Generic helpers with no domain meaning (plural forms, quantity parsing, relative time) | Domain rules (what a "valid" recipe or report is) |
| Versioning by tag, CHANGELOG, the Migration line for a breaking change | Pinning a tag and migrating on upgrade |

- A component takes data and emits events; it never fetches, never reads an app store and never names an app's domain
  type. A need that only one app has stays in that app until a second app wants it.
- Peers (`vue`, `vuetify`, `vue-router`) belong to the app; the library never imports an app.
