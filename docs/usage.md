# Using the package

Moved out of the README. Every component's props, events and slots are in the catalog [components.md](components.md);
snippets for each are in [examples.md](examples.md). Install: [README](../README.md#install).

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
- `UiCollapsibleGroup`: the same list look (one frame, a line between the rows) for sections that open independently.
- Which look: two or more sections in a row are plain rows in a `UiCollapsibleGroup`; `card` is one section alone among
  other content or inside another section; `plain` alone is a part of the page under its heading; `link` is a small extra
  inside a text or a form. Plain rows and cards do not stand side by side.
- `useDisclosure`: the state and ARIA wiring alone, for a custom shell (a table row that expands).
- Styles ship with the component (`collapsible.css`, class prefix `ui-collapsible`): 44 px trigger, visible focus,
  one height transition switched off by `prefers-reduced-motion`. Screen specs in a consumer click
  `.ui-collapsible__trigger`.

Built-in practice tests (`tests/collapsible.test.ts`) cover: axe, button/region ARIA link,
inert collapsed region, heading structure, reveal without auto-close, persistence fallbacks, reduced-motion rule.

## Other guides

- A whole list screen with no CSS of your own, and what an app sets: [guides/list-screen.md](guides/list-screen.md).
- Saved views on a list page and pinned pages in the menu, with the server store contract:
  [guides/pins-and-views.md](guides/pins-and-views.md).
- Forms that validate with `rules` arrays and `v-form`: [form-rules.md](form-rules.md).
- Reviewing a screen built with the package: cite the [UX checklist](ux-checklist.md) (keyboard, focus, 375 px, states,
  uk, dark, motion).
- HTML-only artifacts (reports, atlases, generated sites) use the framework-free language picker,
  `src/static/language-picker.{css,js}` (under 2 KB of script, no dependencies):
  [static-language-picker.md](static-language-picker.md). The theme switch and the copy button have static twins in
  `src/static/ui.{css,js}`: [static-layer.md](static-layer.md).

## Use with AI agents

The package ships what a coding agent needs to use it: the typed exports (`src/index.ts`), the catalog
[components.md](components.md) (props, events, slots, keyboard and a11y notes) and the same catalog as data,
[components.json](components.json), snippets in [examples.md](examples.md), the look rules in
[DESIGN.md](../DESIGN.md) and one skill, [skills/ui/SKILL.md](../skills/ui/SKILL.md) (Agent Skills format, no scripts).
Needs `@evocaslab/ui` 0.38 or newer.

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

The page reads `build.json` (`version`, `commit`, `built_at`, `dirty`) in `useUpdateCheck({ current, fetchBuild })`.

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

## A report page without Vuetify (`@evocaslab/ui/report`)

A read-only page, such as a report in one HTML file, imports `UiAboutPanel`, `UiDataTable`, `UiSummaryChips`,
`UiStaleTabNotice`, `UiThemeSwitch` and `useTheme` from this entry, so it does not carry the styles of the other
parts.

## Without Vuetify (`@evocaslab/ui/activity`)

An app with plain Vue 3 (no Vuetify, no vue-router), such as a Tauri desktop app, imports from this entry:
`UiStatusBar`, `UiActivityLog`, `createActivityLog`, `activityText`, `DEFAULT_ACTIVITY_LABELS`, `UiToastHost`,
`createToasts`, `useToasts`, `UiCopyButton`, `copyText`, `UiTabs`, `UiAboutPanel`, `UiLoadSection`, `UiErrorSnack`,
the buttons (`UiActionButton`, `UiIconButton`), the fields (`UiTextField`, `UiPasswordField`, `UiSelectField`,
`UiCheckboxField`, `UiNumberField`, `UiDateField`, `UiTimeField`) and their types (`UiFieldRule`, `UiSelectOption`).
Bind `UiTabs` to a local ref with `v-model`. The fields support `rules` arrays and `validate()` / `resetValidation()` on
their own; inside a `<v-form>` they join it through `Symbol.for("vuetify:form")` with no Vuetify import.
`tests/activityEntry.test.ts` fails when any file this entry reaches imports `vuetify` or `vue-router`.

```vue
<script setup lang="ts">
import { UiActionButton, UiCheckboxField, UiTextField } from "@evocaslab/ui/activity";
import { ref } from "vue";

const email = ref("");
const remember = ref(false);
</script>

<template>
  <UiTextField v-model="email" kind="email" label="Email" :rules="[(v) => v.includes('@') || 'Enter an email']" />
  <UiCheckboxField v-model="remember" label="Keep me signed in" />
  <UiActionButton type="submit" variant="primary">Continue</UiActionButton>
</template>
```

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

English is the default. One call at the root translates every text of the kit; `UI_TEXT_UK` is the whole Ukrainian set.
Set `<html lang="uk">` too, which picks the plural forms:

```ts
import { provideUiText, UI_TEXT_UK } from "@evocaslab/ui";

provideUiText(UI_TEXT_UK, app);
// Your own wording over it, or a language that changes while the app runs (a ref or a getter):
provideUiText(() => (locale.value === "uk" ? { ...UI_TEXT_UK, page: { ...UI_TEXT_UK.page, retry: "Ще раз" } } : {}), app);
```

The groups are `shell`, `list`, `page`, `dialog`, `locale`, `theme`, `themePanel`, `appearance` and `parts` (the small parts: loader,
status bar, chip filter, slide deck, run steps, activity log). The older keys (`uiShellConfigKey`, `uiListConfigKey`, ...)
keep working, and `provideUiText` wins over them. A component's own text prop wins over both.

`UiAuthCard`, `UiSignInFlow` and its steps **need Vuetify** and will not work without it. `UiSignInFlow` also expects
the second step to take a pending token; an API that wants the same login sent again with the code does not fit it.
Such an app keeps its own sign-in and register forms. `UiChangePasswordForm` works without Vuetify.

## Your brand: a Brandforge kit

An app with a [Brandforge](https://github.com/evocaslab/brandforge) kit imports the kit's tokens, then one file of this
library. The components take the kit's colours and fonts, light and dark, following the kit's own theme rules. A kit
changes an app's look with values only: [what a kit may and may not set](#what-a-kit-may-and-may-not-set).

With Vite, the plugin gives colours, fonts and logo in one import:

```ts
// vite.config.ts
import { brandPlugin } from "@evocaslab/ui/vite";
plugins: [vue(), brandPlugin()], // or brandPlugin({ dir: "../brand/generated" }), from the Vite root

// main.ts, after the app's imports of tokens.css or base.css of this library
import brand from "virtual:ui-brand";
app.use(brand);
```

For TypeScript add `"@evocaslab/ui/vite/client"` to `compilerOptions.types`.

Without Vite, import the two files, and give `UiBrand` the pictures so it draws the mark without a `logo` slot:

```ts
import "../brand/generated/tokens.css";
import "@evocaslab/ui/brand.css"; // after it, and after tokens.css or base.css if the app imports them
import { brandKit, uiBrandKitKey } from "@evocaslab/ui";

app.provide(uiBrandKitKey, brandKit({ "mark.svg": markUrl }));
```

- **Roles the kit needs**: `paper`, `ink`, `primary`. Without `on-primary` the paper colour is the text on the primary. `surface`, `surface-sunken`, `muted` (or
  `secondary`), `border-strong`, `primary-text`, `focus`, `danger`, `success` and `warning` are used when the kit has
  them and derived otherwise (`error` stands in for `danger`). Fonts: running text takes `--font-body`, else the system's;
  headings take `--font-display`, else `--font-sans`, which may ship one heavy weight only.
- **Contrast**: a colour that reads well in a logo can fail as a button border or as text. Check the kit in a test; the
  list names each failing pair with its ratio, and a colour it cannot read is a failure too:

  ```ts
  import { brandContrastProblems } from "@evocaslab/ui/testing";

  expect(brandContrastProblems(read("brand/generated/tokens.css"), read("node_modules/@evocaslab/ui/src/brand.css"))).toEqual([]);
  ```

- **Change one thing**: set any `--ui-*` variable in the app's own CSS after the import (`:root:root` for the colour and
  font roles, `:root` for the rest).
- **With Vuetify**: this file colours the library's own components. Vuetify's (dialogs, buttons, auth cards, fields, bars)
  read the Vuetify theme, so give it the kit too, and keep `data-theme` with Vuetify's theme: the kit's CSS and `UiBrand`
  follow that attribute (else the system's), not Vuetify. Do not import `vuetify.css` as well.

  ```ts
  import { brandVuetifyThemes } from "@evocaslab/ui";
  import tokens from "../brand/generated/tokens.json";

  createVuetify({ theme: { themes: brandVuetifyThemes(tokens) } });

  // In the root component (`useTheme` is Vuetify's here, not the one of this package):
  import { watch } from "vue";
  import { useTheme } from "vuetify";

  const theme = useTheme();
  watch(() => theme.global.current.value.dark, (dark) => (document.documentElement.dataset.theme = dark ? "dark" : "light"), { immediate: true });
  ```

- An app without a kit imports nothing new and looks as before.

### What a kit may and may not set

A kit is the only way an app changes how the shared parts look. It is a list of values on `:root`: Brandforge writes
the colours and fonts, and the app may add corners and density in a second `:root` block. The demo page
"Use your brand" shows one list screen under three kits.

| A kit sets | Values | Default without it |
| --- | --- | --- |
| Colour roles, light and dark | `--color-paper`, `--color-ink`, `--color-primary` (required); `--color-surface`, `--color-surface-sunken`, `--color-muted`, `--color-border-strong`, `--color-on-primary`, `--color-primary-text`, `--color-danger`, `--color-success`, `--color-warning` | derived from the three required ones |
| Focus colour | `--color-focus` | the ink |
| Font | `--font-body`, `--font-display` | the system's |
| Corners | `--kit-radius-control` (buttons, fields, and the menus that open from them), `--kit-radius-card` (cards, panels, framed groups), `--kit-radius-chip` (chips, pill buttons) | each part's own |
| Density | `--kit-control-height` (fields and list controls; under 2.75rem, 44 px, it counts as 2.75rem), `--kit-row-height` (the minimum height of a table row) | each part's own |

A kit may not:

- write a rule on a `.ui-*` class, or an element rule that reaches a part ([global CSS](global-css.md));
- set a control height, or any other size of a control, under the target size of 44 px;
- change keyboard behaviour, focus order or the focus ring's width and offset, or hide the ring;
- set anything else: a need the values do not cover is a library task.

`@evocaslab/ui/lint` ([look rules](look-lint.md)) reports the rules on `.ui-*` classes and the element rules;
`brandContrastProblems` fails text under 4.5:1 and control parts (borders, focus ring, accent, danger, success,
warning) under 3:1. An app runs it over its own kit:

```ts
// brand.test.ts in the app
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { brandContrastProblems } from "@evocaslab/ui/testing";

const read = (path: string): string => readFileSync(path, "utf8");

it("the brand kit passes the contrast check", () => {
  expect(brandContrastProblems(read("brand/generated/tokens.css"), read("node_modules/@evocaslab/ui/src/brand.css"))).toEqual([]);
});
```

Why the mapping is a CSS file here and not a Brandforge export: the `--ui-*` names belong to this library and change
with it, in one commit; `--color-<role>` and `--font-<family>` are Brandforge's documented output. An export would copy
this library's names into the generator, where a rename breaks them silently until each app rebuilds its kit.

## Find unfinished pages

`plainElementProblems` reads a page in a real browser and returns what still looks unfinished. Call it on each route of
the app's Playwright smoke test and log the count first; fail on the list once it is empty.

```ts
import { plainElementProblems } from "@evocaslab/ui/testing/plain-elements";

const problems = await page.evaluate(plainElementProblems);
console.log(`plain elements on ${page.url()}: ${String(problems.length)}`, problems);
```

| Rule | Named when |
| --- | --- |
| `plain-control` | a button, field, select or text area looks exactly like the browser's default (checkboxes and radio buttons are not looked at) |
| `no-heading` | no visible `h1` |
| `no-description` | no text under the `h1` that says what the page is for |
| `many-headings` | a second `h1` outside a dialog; a page template brings its own, so the app's shell title is then not a heading |
| `many-primary` | more than one main action on the page or in one dialog |
| `hand-made` | a dialog, table, tab list, menu, tooltip, switch or alert that neither the kit nor Vuetify drew |

A case that is meant to be so gets `data-ui-plain="why"` on the element or a box around it; an empty reason does not
count.

## Check an app's own styles

`@evocaslab/ui/lint` finds raw colours, own spacing, columns that cannot shrink and other repeated faults in the app's
files and repairs those with one right answer: [look-lint.md](look-lint.md).

## Walk every page

`walkPages` opens the app's pages in every width (360, 768, 1280), theme, language and amount of rows (none, one, many)
and returns what looks wrong, one entry per place. The app says how to answer its requests and where it keeps the
language:

```ts
import { walkLines, walkPages } from "@evocaslab/ui/testing/page-walk";

test("every page looks right", async ({ context }) => {
  const findings = await walkPages(context, {
    pages: ["/tasks", { path: "/settings", rows: ["many"] }],
    setUp: async (page, { language, rows }) => {
      await page.addInitScript((code) => localStorage.setItem("locale", code), language);
      await page.route("**/api/tasks", (route) => route.fulfill({ json: tasks(rows) }));
    },
    ready: (page) => page.getByRole("heading", { level: 1 }).waitFor(),
  });
  expect(walkLines(findings)).toEqual([]);
});
```

| Kind | Named when |
| --- | --- |
| `low-contrast` | letters are too close to a colour under them (4.5:1, large text 3:1), in either theme |
| `side-scroll` | the page is wider than the screen; the entry names the box that sticks out |
| `cut` | text or a control is cut by a box, sticks out of its card, or ends in dots with the full text nowhere |
| `double-scroll` | a large box has its own scroll bar in a page or box that scrolls too |
| `covered` | a fixed or sticky bar or message lies on content that no scrolling brings out |
| `overlap` | two texts of one layer lie on each other |
| `small-target` | a control is too small for a finger (below 1024 px, where the walk switches touch on) |
| `jump` | the page moves while it loads |
| `hidden-focus` | a control looks the same with the keyboard focus on it |
| `repainted` | an element rule outside every cascade layer changes the colours of a library control ([global CSS](global-css.md)) |
| `not-switched` | the page did not take the asked theme |

Fill `rows: "many"` with the longest real texts (Ukrainian ones too): short sample rows hide most cuts. What is meant to
be so goes into `allow` with a kind, a selector and a reason; an empty reason throws. An app whose theme does not
follow the system passes `setTheme`.

## Under Vuetify: one import

A Vuetify app imports one file and drops its own `--ui-field-*`, `--ui-shell-*` and similar mappings:

```ts
import "@evocaslab/ui/vuetify.css";
```

The components then take the theme's colours, light and dark, themed subtrees and overlays included. To change one
variable, set it on `.v-application` (a rule on `:root` alone does not reach elements that carry a theme). Fonts and
radii stay as they were. An app uses this or `brand.css`: with both, the Vuetify theme wins for the colours, so put
the kit's colours into the theme.

## Icons by meaning

The kit draws one icon per meaning as inline SVG (Material Design Icons paths), with no icon font or package: `save`,
`delete`, `edit`, `add`, `refresh`, `search`, `settings`, `copy`, `close`, `back`, `download`, `upload`, `confirm`,
`warning`, `info`, `success`, `error`, `help`, `fullscreen`, `fullscreenExit`, `security`, `report`, `bookmark`.

```ts
import { uiIconsKey } from "@evocaslab/ui";
import { mdiTrashCanOutline } from "@mdi/js";

app.provide(uiIconsKey, { delete: mdiTrashCanOutline, refresh: "" }); // swap one icon, hide another
```

An `icon` prop of a button or dialog takes a meaning (`icon="save"`), an SVG path or, on the Vuetify-based dialogs, a
name of your icon set (`mdi-bell`). An explicit prop wins over the override. `uiDialogConfigKey`'s `icons` wins over
`uiIconsKey` for the dialog title bar.

The icons of the action buttons and of `UiTabs` are drawn filled, as MDI paths are. An app whose paths are outlines sets,
once on `:root`, `--ui-icon-fill: none` and `--ui-icon-stroke: currentColor` (`--ui-icon-stroke-width`, default 2, in
units of the 24 grid). That covers the kit's own icons in those places too, so swap them for outlines with `uiIconsKey`.
The drag handle's grip stays filled.

## Look: `--ui-*` variables

No Vuetify dependency; fields, stat cards and load-section errors follow variables: `--ui-field-border`,
`--ui-field-border-width`, `--ui-field-focus`, `--ui-field-radius`, `--ui-card-bg`, `--ui-card-border`,
`--ui-card-shadow`, `--ui-alert-bg`, `--ui-alert-border`, `--ui-alert-fg`, `--ui-alert-radius`. Toggle chips (`UiSummaryChips`) read `--ui-chip-border` (a `border` shorthand),
`--ui-chip-radius`, `--ui-chip-bg` and `--ui-chip-fg`; the `UiCollapsible` trigger reads `--ui-chip-radius` (at most `--ui-control-radius`) and `--ui-chip-bg`. Both beat a
host's global `button` / `button:not(.v-btn)` rule by specificity, so a host sets these variables instead. The
`UiTooltip` bubble reads `--ui-tooltip-bg` and `--ui-tooltip-fg` (default `Canvas` / `CanvasText`). Class `ui-material` on
an ancestor sets a Vuetify-like preset (muted outline, blue focus, card shadow, tinted error box).

## Pages, lists and dialogs

```ts
import { DiscardDialog, MovableDialog, DialogTitle, RouteAnnouncer, useUnsavedGuard, useUrlState,
  pageCount, pageOffset, uiDialogConfigKey } from "@evocaslab/ui";
app.provide(uiDialogConfigKey, { text: { close: "Закрити" }, icons: { close: mdiClose }, storagePrefix: "app.dialog." });
```

- `UiPageList :list` (a `useList` or `useClientList` list, so the app needs `vue-router`) is a whole list page;
  `UiPageForm` is a form page with Save, Cancel and, with `model`, the unsaved-changes question (`DiscardDialog`, which
  needs Vuetify, or the `discard` slot). See the `page-templates` demo page.
- `RouteAnnouncer :path="route.path" :title="formattedTitle"` (empty title = not loaded yet).
- `useUrlState(fromQuery, toQuery, resetKeys)` and `pageOffset` / `pageCount` for paged lists.
- `MovableDialog name="…"` with `DialogTitle` inside; `useUnsavedGuard(open, () => form)` with `DiscardDialog :guard`.
- Needs `vue`, `vuetify` and `vue-router` in the app. Tests: `tests/lists.test.ts`, `routeAnnouncer.test.ts`, `dialogs.test.ts`.

## Upgrading

1. Change the tag in the consumer's `package.json` (`#vX.Y.Z`), run `pnpm install`.
2. Read [CHANGELOG.md](../CHANGELOG.md) between the two tags, the **Migration** lines first.
3. Run your tests; if they fail, stay on the old tag and open an issue.

A fix needed in the library is a branch here and a new patch release, never a local override in the consumer.
