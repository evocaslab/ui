# ui

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/logo-full-en-dark.svg">
  <img src="brand/logo-full-en.svg" alt="ui: shared Vue components" width="260">
</picture>

Accessible Vue 3 components for apps: dialogs, forms, fields, lists and tables, navigation and an app shell, with
keyboard and screen-reader behaviour tested on every component, light and dark themes, and a phone-width layout. Works
with or without Vuetify (a peer dependency). Docs and a live page per component: <https://docs.evocaslab.com/ui/>.

evocaslab shared Vue package. One component. Every app. Brand kit (mission, vision, voice, mark, colours):
[brand/BRAND.md](brand/BRAND.md); check it with `brandkit check . --strict` (from the brandkit tool). Rules for libraries: HQ
[shared-libraries](https://github.com/evocaslab/hq/blob/main/practices/shared-libraries.md).

## Install

A git dependency pinned to an exact tag, never a range or a branch (the lockfile diff is the upgrade):

```bash
pnpm add github:evocaslab/ui#v0.49.2
```

`vue` and `vuetify` are peer dependencies: the consumer's single copy is used. The package ships TypeScript and
`.vue` sources (`exports` points at `src/index.ts`), so the consumer's Vite compiles them; there is no `dist/`.
CI runs the gate (`.github/workflows/check.yml`), a tag build (`.github/workflows/release.yml`, no publish step) and
the docs site (`.github/workflows/pages.yml`, below).

## Where it runs

The components are Vue 3 SFCs compiled by the consumer's Vite: anything that runs a Vite + Vue 3 build can use them.
No CDN or network is needed at run time, but the consumer bundles its own fonts and icons (`@mdi/font` in the demo).

| Place | Constraints | Example or test |
| --- | --- | --- |
| Web pages and apps (Vite + Vue 3) | Pin a tag (Install); `vue` and `vuetify` are the app's single copies. | The demo and [docs site](https://docs.evocaslab.com/ui/); the HQ web app (`web/hq` in [evocaslab/hq](https://github.com/evocaslab/hq)) |
| Tauri 2 desktop GUI | WebKitGTK (Linux), WebView2 (Windows), WKWebView (macOS): no CDN, fonts bundled; the backend is the shell's `invoke`. | A private desktop app pins a tag; `createBackendCall` and `useFileDrop` (Desktop app pieces below), `tests/appPieces.test.ts` |
| Offline single-file HTML (reports, generated sites) | No Vue at all: the framework-free language picker, its CSS and JS inlined, under 2 KB of script. | [docs/static-language-picker.md](docs/static-language-picker.md), `tests/staticLanguagePicker.test.ts` |
| Offline single-file HTML with Vue components | One inlined bundle (a single-file Vite plugin); fonts and icons as data URLs. | Not tried yet |
| WXT browser extensions (MV3) | The extension CSP forbids remote code and `eval`: SFCs are precompiled, so the runtime-only Vue build is enough; popups are narrow. | Not tried yet |
| Tauri mobile or Capacitor | A phone-width layout and 44 px targets are tested; no device run yet. | `e2e/phone-width.spec.ts`; a device: not tried yet |
| VitePress docs sites | Server rendering: `useId` ids are SSR-safe, the rest of the browser access is not checked under SSR. | Not tried yet |
| Embeddable widgets (custom elements) | Component CSS is imported into the document, so a shadow root does not get it. | Not tried yet |
| Electron | The Chromium renderer, as in a web app. | Not tried yet |

## Find a component

Run `just demo` to click through every component and helper (60 pages, a light/dark/system theme menu), or open the
public docs site <https://docs.evocaslab.com/ui/> (start with `#/getting-started`), or read
[docs/components.md](docs/components.md), the catalog: for every component what it is for, its props (type, default,
required), events and slots, and the keyboard and accessibility notes. Copy-paste snippets are in
[docs/examples.md](docs/examples.md): an index of every page with its exports, then a usage snippet for each. Both are
generated (`just demo-docs`) and a test fails when they are stale. The snippets below show only a few.

Reviewing a screen built with the package: cite the [UX checklist](docs/ux-checklist.md) (keyboard, focus, 375 px, states, uk, dark, motion).

HTML-only artifacts (reports, atlases, generated sites) use the framework-free language picker, `src/static/language-picker.{css,js}`
(under 2 KB of script, no dependencies): [docs/static-language-picker.md](docs/static-language-picker.md).

## Use

```vue
<script setup lang="ts">
import { UiAccordion, UiCollapsible } from "@evocaslab/ui";
</script>

<template>
  <!-- Independent section: a button with aria-expanded/aria-controls and an inert region while closed -->
  <UiCollapsible v-model="open" :heading-level="3" persist-key="app.settings.help">
    <template #title>Help</template>
    Body stays mounted while collapsed, so typed values survive.
  </UiCollapsible>

  <!-- Exclusive accordion: one named section open at a time -->
  <UiAccordion v-model="current">
    <UiCollapsible name="a"><template #title>A</template>…</UiCollapsible>
    <UiCollapsible name="b"><template #title>B</template>…</UiCollapsible>
  </UiAccordion>
</template>
```

- `UiCollapsible`: props `lazy`, `reveal` (opens, never closes), `heading-level` (2–6, button inside the heading),
  `persist-key` (remembered per user toggle, never by `reveal`), `name` (inside `UiAccordion`); `v-model` is the
  open state; slots `title` (scoped `open`) and default.
- `UiAccordion`: `v-model` is the open section's `name` or `null`.
- `useDisclosure`: the state and ARIA wiring alone, for a custom shell (a table row that expands).
- Styles ship with the component (`collapsible.css`, class prefix `ui-collapsible`): 44 px trigger, visible focus,
  one height transition switched off by `prefers-reduced-motion`. Screen specs in a consumer click
  `.ui-collapsible__trigger`.

Built-in practice tests (`tests/collapsible.test.ts`) follow
[HQ collapsibles](https://github.com/evocaslab/hq/blob/main/practices/collapsibles.md): axe, button/region ARIA link,
inert collapsed region, heading structure, reveal without auto-close, persistence fallbacks, reduced-motion rule.

## Use with AI agents

The package ships what a coding agent needs to use it: the typed exports (`src/index.ts`), the catalog
[docs/components.md](docs/components.md) (props, events, slots, keyboard and a11y notes), snippets in
[docs/examples.md](docs/examples.md), the look rules in [DESIGN.md](DESIGN.md) and one skill,
[skills/ui/SKILL.md](skills/ui/SKILL.md) (Agent Skills format, no scripts). Needs `@evocaslab/ui` 0.38 or newer.

```bash
npx skills add evocaslab/ui
```

Or point the agent at `node_modules/@evocaslab/ui/skills/ui/SKILL.md` and `DESIGN.md`. The agent should not install or
upgrade the package: the consumer sets the tag (see Install). There is no CLI, so no `--json` contract applies.

## Vite dev server

Exclude the package from dependency pre-bundling, or Vite loads its `.ts` twice (once as `?v=…`, once plain) and
configs provided with `uiShellConfigKey` / `uiListConfigKey` never reach the components:

```ts
// vite.config.ts
export default defineConfig({ optimizeDeps: { exclude: ["@evocaslab/ui"] } });
```

## Build stamp (`@evocaslab/ui/vite`)

```ts
// vite.config.ts: writes dist/build.json and defines __BUILD_*__
import { buildInfo } from "@evocaslab/ui/vite";

const { plugin, define } = buildInfo({ name: "app-build-info", envCommit: ["APP_BUILD_COMMIT"], envDirty: ["APP_BUILD_DIRTY"] });
export default defineConfig({ plugins: [plugin], define });
```

The page reads `build.json` (`version`, `commit`, `built_at`, `dirty`) in `useUpdateCheck({ fetchVersion })`.

## Test helpers (`@evocaslab/ui/testing`)

jsdom has no `HTMLDialogElement.prototype.showModal` or `close`; a component built on `useNativeDialog` needs them in
its tests:

```ts
// vitest setup file, or a beforeAll / afterAll pair
import { installDialogStandIns } from "@evocaslab/ui/testing";

const uninstall = installDialogStandIns(); // Escape on the document then fires cancel and closes the top dialog
```

`expectLocaleParity(en, { uk, ru })` throws when a locale lacks a key of `en`, has an extra one, or uses other
`{placeholders}` (`localeParityProblems` returns the same lines as a list).

## Without Vuetify (`@evocaslab/ui/activity`)

An app with plain Vue 3 (no Vuetify, no vue-router), such as a Tauri desktop app, imports from this entry:
`UiStatusBar`, `UiActivityLog`, `createActivityLog`, `activityText`, `DEFAULT_ACTIVITY_LABELS`, `UiToastHost`,
`createToasts`, `useToasts`, `UiCopyButton`, `copyText` and their types. `tests/activityEntry.test.ts` fails when any
file it reaches imports `vuetify` or `vue-router`.

```ts
import { createActivityLog, UiActivityLog, UiStatusBar } from "@evocaslab/ui/activity";

const log = createActivityLog();
log.push({ level: "error", source: "Login", message: "Could not sign in", detail: "TOKEN_EXPIRED 401" });
```

The status bar is not pinned by itself: put it in a wrapper with `position: sticky; bottom: 0` where the app wants it.

## Desktop app pieces (Tauri or browser)

For an app whose page runs both inside a desktop shell and in a browser or dev server. No Tauri package is needed:
the shell's bridge is found on `window`, and Tauri-only events come in through a function the app passes.

```ts
import { BackendError, createBackendCall, createTranslator, useFileDrop, usePersistedRef } from "@evocaslab/ui";
import { getCurrentWebview } from "@tauri-apps/api/webview"; // only in the desktop build

// Tauri `invoke` in the shell, else POST /api/<command> with the args as JSON; failures are BackendError
// (kind: command | http | network | decode).
const call = createBackendCall<{ list_items: { args: { folder: string }; result: string[] } }>({ baseUrl: "/api" });
const items = await call("list_items", { folder: "inbox" });

// Dropped or picked files (browser), or paths (shell), checked by the same rules as UiFileInput.
const { dragging, take } = useFileDrop({
  accept: ".csv",
  onDrop: ({ files, paths, rejected, rejectedPaths }) => { /* ... */ },
  shell: (handler) => getCurrentWebview().onDragDropEvent(({ payload }) => handler(payload)),
});

// Remembered between visits; memory only when storage is blocked; a stored value that fails `validate` is dropped.
const density = usePersistedRef<"compact" | "comfortable">("density", "comfortable", {
  prefix: "app.",
  validate: (value): value is "compact" | "comfortable" => value === "compact" || value === "comfortable",
});

// `t()` takes only the keys of `en`; a text missing in `uk` falls back to `en`.
const t = createTranslator({ defaults: en, locales: { uk }, locale }); // locale: a ref, e.g. useLocale().locale
t("filesTaken", { count: 3 }); // "{count} files taken"
```

## Look: `--ui-*` variables

No Vuetify dependency; fields, stat cards and load-section errors follow variables: `--ui-field-border`,
`--ui-field-border-width`, `--ui-field-focus`, `--ui-field-radius`, `--ui-card-bg`, `--ui-card-border`,
`--ui-card-shadow`, `--ui-alert-bg`, `--ui-alert-border`, `--ui-alert-fg`, `--ui-alert-radius`. Toggle chips (`UiSummaryChips`) read `--ui-chip-border` (a `border` shorthand),
`--ui-chip-radius`, `--ui-chip-bg` and `--ui-chip-fg`; the `UiCollapsible` trigger reads `--ui-chip-radius` and `--ui-chip-bg`. Both beat a
host's global `button` / `button:not(.v-btn)` rule by specificity, so a host sets these variables instead. The
`UiTooltip` bubble reads `--ui-tooltip-bg` and `--ui-tooltip-fg` (default `Canvas` / `CanvasText`). Class `ui-material` on
an ancestor sets a Vuetify-like preset (muted outline, blue focus, card shadow, tinted error box).

## Upgrading

1. Change the tag in the consumer's `package.json` (`#vX.Y.Z`), run `pnpm install`.
2. Read [CHANGELOG.md](CHANGELOG.md) between the two tags, the __Migration__ lines first.
3. Run the consumer's gate and its compatibility test; if red, stay on the old tag and file an item.

A fix needed in the library is a branch here and a new patch release, never a local override in the consumer.

## Develop

```bash
just setup-all   # tools, hooks (needs Node.js and pnpm)
just q-fast      # edit loop
just q-check     # full gate: vue-tsc, ESLint smell rules, Vitest (with axe a11y checks), script checks
just q-changelog-tags     # released CHANGELOG sections equal their tags (new entries go under Unreleased)
just q-perf      # list performance: the 10 000-row demo's scroll fps and filter re-render ms (not in the gate)
just release 0.2.0        # on a clean main with a gate pass (local or HQ's ship): tag v0.2.0 (add `push` to push it)
```

The public API is what `src/index.ts` exports. Tags are never moved or deleted.

## Pages, lists and dialogs

```ts
import { DiscardDialog, MovableDialog, DialogTitle, RouteAnnouncer, useUnsavedGuard, useUrlState,
  pageCount, pageOffset, uiDialogConfigKey } from "@evocaslab/ui";
app.provide(uiDialogConfigKey, { text: { close: "Закрити" }, icons: { close: mdiClose }, storagePrefix: "app.dialog." });
```

- `RouteAnnouncer :path="route.path" :title="formattedTitle"` (empty title = not loaded yet).
- `useUrlState(fromQuery, toQuery, resetKeys)` and `pageOffset` / `pageCount` for paged lists.
- `MovableDialog name="…"` with `DialogTitle` inside; `useUnsavedGuard(open, () => form)` with `DiscardDialog :guard`.
- Needs `vue`, `vuetify` and `vue-router` in the app. Tests: `tests/lists.test.ts`, `routeAnnouncer.test.ts`, `dialogs.test.ts`.

## Demo and examples

`just demo` runs a visual demo (Vite + Vuetify, `demo/`): a home page (`#/`) with a search box and a card per page, a
getting-started guide (`#/getting-started`: install line of this build, setup, first component, AI agents, upgrading),
the changelog (`#/changelog`, `CHANGELOG.md` read at build time, an id per version: `#/changelog#0.63.0`), then one page per export with live examples, a usage snippet (syntax-highlighted at build time by Shiki, a dev dependency; the demo ships no highlighter; the Copy button copies the plain text) and a "View source on GitHub" link,
the props with a link to each component's source, keyboard and accessibility notes, an "Edit this page on GitHub" link
(its entry in `demo/registry.ts`) and previous/next links. The header has the library's theme menu (light, dark or the
system's, remembered per browser as `ui-demo.theme.v1`) and a link to the GitHub repository; the drawer has the
component filter (`/` jumps to it), the guides, the source link and the build stamp; a skip link is the first Tab
stop. Sections have ids for deep links (`#/collapsible#keyboard`; also `example-N`, `api`, `accessibility`); the site
links in one place are `demo/site.ts`. `just demo-build` builds it into `dist-demo/`, a static site (relative base, hash routes) that any file server can host:
`python3 -m http.server -d dist-demo` and open `http://localhost:8000/#/collapsible`; every page has that deep link
(`#/<slug>`, slugs in `demo/registry.ts`). A dev-only `?data=worst` (or `empty`, `one`) before the hash swaps the
examples' records for the worst-case fixture, `http://localhost:8000/?data=worst#/list-table`; the catalogue and the
pages it covers are in [docs/worst-case-data.md](docs/worst-case-data.md). The
demo is not part of the package. The same build is the public docs site, <https://docs.evocaslab.com/ui/> (for
example `https://docs.evocaslab.com/ui/#/collapsible`): `.github/workflows/pages.yml` builds it on every push to
`main` with `UI_DEMO_SITE_URL` set, which adds the meta Content-Security-Policy, the canonical link and the referrer
policy to the page, checks the output with `scripts/docs/check_site.sh` and deploys it to GitHub Pages (a pull request
only builds and checks). `pnpm e2e` (a gate stage) opens every demo page at 360 and 412 px, light and dark, in headless Chrome and fails when the page is wider than the viewport, and runs axe (contrast and heading order included) on every page in light and dark, and compares the first screen of every page with a committed screenshot (`e2e/visual.spec.ts-snapshots/`, Linux + Chromium, light, dark and the `uk-UA` browser locale, plus the three long-label dialogs open in the `uk` pass; regenerate with `pnpm e2e:update` and review the PNG diff in the same commit), and opens the confirm, form, details and discard dialogs with ~35-character Ukrainian labels at 360, 480 and 768 px and fails when any element in them is wider than its box (`e2e/dialog-fit.spec.ts`), and opens every page with the worst-case data at 320 px and at 200 % text and fails on sideways scroll, a cut-off control, clipped text or a broken image (`e2e/worst-case.spec.ts`); a new demo page is covered by `demo/registry.ts` automatically. The page `#/list-performance` holds a 10 000-row
table (virtual rows); `just q-perf` scrolls it and times a filter change (`e2e/list-perf.perf.ts` with
`playwright.perf.config.ts`, outside the gate because the numbers follow the machine's load) and prints one line:
`PERF list-10000: fps-median=… frame-p95=…ms filter-median=…ms … load=…`. [docs/examples.md](docs/examples.md) holds the same snippets (generated
by `just demo-docs`); `tests/demo.test.ts` fails when an export lacks a page or the doc is stale.

## License

- Code: MIT ([LICENSE](LICENSE)).
- Docs and prose: CC BY 4.0.
- The name, logo and brand assets are all rights reserved; the bundled Inter fonts keep their OFL licence.

Details: [NOTICE](NOTICE).

## Security

Report a vulnerability privately, never in a public issue: [SECURITY.md](SECURITY.md).

## Needs

Generated from `needs.yaml` (`scripts/needs.py render`).

<!-- needs:begin (generated by scripts/needs.py render; do not edit) -->
| Need | Contexts | Level | Why |
| --- | --- | --- | --- |
| `git` (tool) | develop, release | required | version control and worktrees |
| `just` (tool) | develop, test, release | required | every command is a recipe |
| `uv` (tool) | develop, test | required | runs the Python scripts, their tests and the gate hooks |
| `python` (tool) | develop, test | required | the interpreter uv installs for the scripts and their tests |
| `node` (tool) | develop, test, release | required | Vite, vitest, vue-tsc and Playwright run on Node |
| `pnpm` (tool) | develop, test, release | required | installs the locked dependencies (version: packageManager in package.json) and runs every tool |
| `prek` (tool) | develop | required | runs the gate hooks (.pre-commit-config.yaml) |
| `gh` (tool) | develop, release | required | pull requests, issues and the tag release |
| `chromium` (data) | develop, test (phone-width) | required | the phone-width Playwright check (q-check, e2e/) measures the built demo in Chromium |
| `chromium (ci)` (data) | ci (phone-width) | required | the CI gate runs the phone-width Playwright check; the workflow installs Chromium with its libraries |
| `libnss3,libnspr4,libasound2t64` (package) | develop, test (phone-width) [linux] | required | Chromium's shared libraries (pnpm exec playwright install-deps chromium) |
| `fonts-dejavu-core` (package) | develop, test, ci (phone-width) [linux] | required | e2e/visual.css pins the screenshots' text font to DejaVu Sans; another font fails every baseline |
| `registry.npmjs.org,pypi.org,github.com,cdn.playwright.dev` (network) | develop, test, release | required | the first install, the hook repos, Chromium and pnpm audit need it; later runs work offline |
<!-- needs:end -->
