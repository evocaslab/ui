# Using the package

The reference for a consumer app: what each entry point holds, where the components run, the setup a Vite app needs,
and the pieces beyond the components. The install line and a first example are in the [README](../README.md); every
component, prop, event and slot is in the generated catalog, [components.md](components.md).

## Install notes

`vue` and `vuetify` are peer dependencies: the consumer's single copy is used (`leaflet` too, only for
`@evocaslab/ui/map`). The package ships TypeScript and `.vue` sources (`exports` points at `src/index.ts`), so the
consumer's Vite compiles them; there is no `dist/`. CI runs the gate (`.github/workflows/check.yml`, once a day through
`nightly.yml`), a tag build (`.github/workflows/release.yml`, no publish step) and the docs site
(`.github/workflows/pages.yml`, see [demo.md](demo.md)).

From the first npm release the package is also `pnpm add @evocaslab/ui@<version>` (exact version); until then use the
git tag from the README.

## Entry points

One package, separate `exports` entries; each is imported alone and pulls nothing outside its column
(`tests/entryPoints.test.ts`, which also holds a size budget per entry in `tests/entryBudgets.json`).

| Entry | Holds | Depends on |
| --- | --- | --- |
| `@evocaslab/ui` | the Vue components and composables | `vue` (peer), `vuetify` and `vue-router` (optional peers) |
| `@evocaslab/ui/chart` | `UiChart.vue` (inside `UiChartFrame`) | the root's peers, chart core |
| `@evocaslab/ui/map` | `UiMap` and `UiPointPicker` over the app's own raster tiles ([choice of library](design/map-picker.md)) | the root's peers, `leaflet` (optional peer; `@types/leaflet` to type-check) |
| `@evocaslab/ui/chart/core` | pure chart renderer: spec and rows in, SVG and table HTML out | nothing (no Vue, no DOM) |
| `@evocaslab/ui/static/ui.css`, `/static/ui.js`, `/static/manifest.json` | the framework-free static layer | nothing |
| `@evocaslab/ui/static/chart.js`, `/static/chart.css` | `<ui-chart>`: a server-drawn chart made interactive, no framework; time-range buttons, hidden text table, bar click lists a period | nothing |
| `@evocaslab/ui/static/tokens.css`, `/static/parts.css`, `/static/parts.js` | framework-free design tokens, `.ui-card`, `<ui-badge>` with tooltip, `<ui-chips>` filter chips | nothing |
| `@evocaslab/ui/focus.css` | the shared focus ring | nothing |
| `@evocaslab/ui/tokens.css`, `/tokens.json` | generated `--ui-*` design tokens (colour roles light and dark, fonts, radii, shadows, focus) and the same as W3C DTCG JSON; one source, `just release-tokens` regenerates both | nothing |
| `@evocaslab/ui/base.css` | reset, typography, focus ring, forced colours and print rules; imports the tokens itself | tokens |

The public API is what `src/index.ts` exports.

## Where it runs

The components are Vue 3 SFCs compiled by the consumer's Vite: anything that runs a Vite + Vue 3 build can use them.
No CDN or network is needed at run time, but the consumer bundles its own fonts and icons (`@mdi/font` in the demo).

| Place | Constraints | Example or test |
| --- | --- | --- |
| Web pages and apps (Vite + Vue 3) | Pin a tag (README, Install); `vue` and `vuetify` are the app's single copies. | The demo and [docs site](https://docs.evocaslab.com/ui/) |
| Tauri 2 desktop GUI | WebKitGTK (Linux), WebView2 (Windows), WKWebView (macOS): no CDN, fonts bundled; the backend is the shell's `invoke`. | `createBackendCall` and `useFileDrop` ([Desktop app pieces](#desktop-app-pieces-tauri-or-browser)), `tests/appPieces.test.ts` |
| Offline single-file HTML (reports, generated sites) | No Vue at all: the framework-free language picker, its CSS and JS inlined, under 2 KB of script. | [static-language-picker.md](static-language-picker.md), `tests/staticLanguagePicker.test.ts` |
| Offline single-file HTML with Vue components | One inlined bundle (a single-file Vite plugin); fonts and icons as data URLs. | Not tried yet |
| WXT browser extensions (MV3) | The extension CSP forbids remote code and `eval`: SFCs are precompiled, so the runtime-only Vue build is enough; popups are narrow. | Not tried yet |
| Tauri mobile or Capacitor | A phone-width layout and 44 px targets are tested; no device run yet. | `e2e/phone-width.spec.ts`; a device: not tried yet |
| VitePress docs sites | Server rendering: `useId` ids are SSR-safe, the rest of the browser access is not checked under SSR. | Not tried yet |
| Embeddable widgets (custom elements) | Component CSS is imported into the document, so a shadow root does not get it. | Not tried yet |
| Electron | The Chromium renderer, as in a web app. | Not tried yet |

## Find a component

- `just demo` clicks through every component and helper (60 pages, a light/dark/system theme menu); the public docs
  site is <https://docs.evocaslab.com/ui/> (start with `#/getting-started`). More on the demo: [demo.md](demo.md).
- [components.md](components.md) is the catalog: for every component what it is for, its props (type, default,
  required), events and slots, and the keyboard and accessibility notes.
- [examples.md](examples.md) holds an index of every page with its exports, then a usage snippet for each. Both are
  generated (`just demo-docs`) and a test fails when they are stale.
- Forms that validate with `rules` arrays and `v-form`: [form-rules.md](form-rules.md).
- Reviewing a screen built with the package: cite the [UX checklist](ux-checklist.md) (keyboard, focus, 375 px, states,
  uk, dark, motion).
- HTML-only artifacts (reports, atlases, generated sites) use the framework-free language picker,
  `src/static/language-picker.{css,js}` (under 2 KB of script, no dependencies):
  [static-language-picker.md](static-language-picker.md). The theme switch and the copy button have static twins in
  `src/static/ui.{css,js}`: [static-layer.md](static-layer.md).

## Collapsible and accordion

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

Built-in practice tests (`tests/collapsible.test.ts`) cover: axe, button/region ARIA link,
inert collapsed region, heading structure, reveal without auto-close, persistence fallbacks, reduced-motion rule.

## Use with AI agents

The package ships what a coding agent needs to use it: the typed exports (`src/index.ts`), the catalog
[components.md](components.md) (props, events, slots, keyboard and a11y notes) and the same catalog as data,
[components.json](components.json), snippets in
[examples.md](examples.md), the look rules in [DESIGN.md](../DESIGN.md) and one skill,
[skills/ui/SKILL.md](../skills/ui/SKILL.md) (Agent Skills format, no scripts). Needs `@evocaslab/ui` 0.38 or newer.

```bash
npx skills add evocaslab/ui
```

Or point the agent at `node_modules/@evocaslab/ui/skills/ui/SKILL.md` and `DESIGN.md`. The agent should not install or
upgrade the package: the consumer sets the tag (see the README, Install). There is no CLI, so no `--json` contract
applies.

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
`createToasts`, `useToasts`, `UiCopyButton`, `copyText`, `UiTabs`, `UiAboutPanel`, `UiLoadSection`, `UiErrorSnack`
and their types. Bind `UiTabs` to a local ref with `v-model`. `tests/activityEntry.test.ts` fails when any
file it reaches imports `vuetify` or `vue-router`.

```ts
import { createActivityLog, UiActivityLog, UiStatusBar } from "@evocaslab/ui/activity";

const log = createActivityLog();
log.push({ level: "error", source: "Login", message: "Could not sign in", detail: "TOKEN_EXPIRED 401" });
```

The status bar is not pinned by itself: put it in a wrapper with `position: sticky; bottom: 0` where the app wants it.

There is no separate inline error component: `UiLoadSection` is already the inline alert, and what belongs in the
details differs per app. For an inline error with Retry, put expandable details in the `hint` slot of `UiLoadSection`. The app supplies
safe diagnostic text because only it knows which fields may contain secrets. For errors without a retry action,
keep the same disclosure in the app's own inline alert. `UiErrorSnack` floats at the bottom of the screen.

```vue
<script setup lang="ts">
import { UiCopyButton, UiLoadSection } from "@evocaslab/ui/activity";

defineProps<{ pending: boolean; message: string; detail: string }>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <UiLoadSection label="Inbox" :pending="pending" :error="message" @retry="$emit('retry')">
    <template #hint>
      <details v-if="detail">
        <summary style="min-height: 44px">Technical details</summary>
        <pre style="white-space: pre-wrap; overflow-wrap: anywhere">{{ detail }}</pre>
        <UiCopyButton :value="detail" label="technical details" text="Copy" show-error />
      </details>
    </template>
    <slot />
  </UiLoadSection>
</template>
```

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

## Ukrainian texts and sign-in without Vuetify

English is the default. Ukrainian sets ship for the shell and password texts, the page header texts and the list texts;
provide them once at the root and set `<html lang="uk">`, which picks the plural forms:

```ts
import { LIST_TEXT_UK, PAGE_TEXT_UK, SHELL_TEXT_UK, uiListConfigKey, uiPageConfigKey, uiShellConfigKey } from "@evocaslab/ui";

app.provide(uiShellConfigKey, { text: SHELL_TEXT_UK });
app.provide(uiPageConfigKey, { text: PAGE_TEXT_UK }); // also the save states of UiChangePasswordForm
app.provide(uiListConfigKey, { text: LIST_TEXT_UK });
```

`UiAuthCard`, `UiSignInFlow` and its steps **need Vuetify** and will not work without it. `UiSignInFlow` also expects
the second step to take a pending token; an API that wants the same login sent again with the code does not fit it.
Such an app keeps its own sign-in and register forms. `UiChangePasswordForm` works without Vuetify.

## Look: `--ui-*` variables

No Vuetify dependency; fields, stat cards and load-section errors follow variables: `--ui-field-border`,
`--ui-field-border-width`, `--ui-field-focus`, `--ui-field-radius`, `--ui-card-bg`, `--ui-card-border`,
`--ui-card-shadow`, `--ui-alert-bg`, `--ui-alert-border`, `--ui-alert-fg`, `--ui-alert-radius`. Toggle chips (`UiSummaryChips`) read `--ui-chip-border` (a `border` shorthand),
`--ui-chip-radius`, `--ui-chip-bg` and `--ui-chip-fg`; the `UiCollapsible` trigger reads `--ui-chip-radius` and `--ui-chip-bg`. Both beat a
host's global `button` / `button:not(.v-btn)` rule by specificity, so a host sets these variables instead. The
`UiTooltip` bubble reads `--ui-tooltip-bg` and `--ui-tooltip-fg` (default `Canvas` / `CanvasText`). Class `ui-material` on
an ancestor sets a Vuetify-like preset (muted outline, blue focus, card shadow, tinted error box).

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

## Upgrading

1. Change the tag in the consumer's `package.json` (`#vX.Y.Z`), run `pnpm install`.
2. Read [CHANGELOG.md](../CHANGELOG.md) between the two tags, the **Migration** lines first.
3. Run your tests; if they fail, stay on the old tag and open an issue.

A fix needed in the library is a branch here and a new patch release, never a local override in the consumer.
