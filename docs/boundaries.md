# What the library owns, what apps own

Rule: the org's `service-boundaries` practice. `ui` is one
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
- `leaflet` is an optional peer of the `./map` entry only: just its files (`src/map/`, `UiMap`, `UiPointPicker`) import
  it, so an app without a map does not install it (`scripts/boundaries.sh` checks this).
- The type declarations of a dev-time entry name the tool it plugs into (`eslint` in `src/lint/`, `@playwright/test`
  in `src/testing/`); only those `.d.ts` files may, never code that runs.
- One package, several `exports` entries ([entry points](entry-points.md)). A second package is justified only when (a) it has
  a runtime dependency the others must not carry (a chart library), (b) a consumer that is not a JavaScript build
  needs a published artifact of its own (a Rust crate of the chart core, a tokens crate), or (c) it must release on a
  different cadence than the components. None holds today; vendoring files by tag and hash needs no second package.
