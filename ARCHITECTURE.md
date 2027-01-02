# Architecture

Reviewed against the code on 2027-01-02.

`@evocaslab/ui` is the shared Vue/Vuetify component package of the evocaslab apps (HQ web and others). It
ships TypeScript and `.vue` sources from a git tag; consumers compile them. A demo app shows every export; its build is the public docs site
(<https://docs.evocaslab.com/ui/>, GitHub Pages).
Rules: the org's `architecture-diagrams` practice,
the org's `shared-libraries` practice.

Colours repeat what the shapes already say (person: stadium, service: box, store: cylinder, external: dashed outline),
see the palette in the `architecture-diagrams` practice.

## Context

```mermaid
flowchart LR
    accTitle: Context
    accDescr: The maintainer releases the package as a git tag; consumer apps depend on that tag and compile its sources; an app that uses the map entry has the browser load tiles from the tile server the app chose; GitHub Actions builds the demo into the docs site on GitHub Pages.
    user(["Maintainer [person]"]) -->|"tags a release [git]"| lib["@evocaslab/ui [Vue package]"]
    app["Consumer app [Vue + Vuetify]"] -->|"imports, pinned by tag [pnpm git dependency]"| lib
    lib -->|"demo build on every push to main [Actions pages.yml]"| pages["Docs site: docs.evocaslab.com/ui [GitHub Pages]"]
    app -.->|"[optional] map entry: the browser loads tiles from the URL the app gives [HTTPS]"| tiles["Tile server, chosen by the app [external]"]
    classDef person fill:#F2E6ED,stroke:#A8558A,stroke-width:2px,color:#1B1F24
    classDef service fill:#D9EAF3,stroke:#0072B2,stroke-width:2px,color:#1B1F24
    classDef external fill:#E9E9E9,stroke:#6E6E6E,stroke-width:2px,color:#1B1F24,stroke-dasharray:5 3
    class user person
    class lib service
    class app,pages,tiles external
```

## Containers

```mermaid
flowchart TB
    accTitle: Containers
    accDescr: The package sources are exported through index.ts and the vite helper entry; the Vitest tests, the Playwright phone-width spec and the dev-only demo import them, and a test checks the demo registry against the exports.
    subgraph repo["Repository"]
        src["src/ [Vue + TypeScript]"]
        vite["src/vite/ [build helper entry]"]
        tests["tests/ [Vitest + axe]"]
        e2e["e2e/ [Playwright]"]
        demo["demo/ [Vite + Vuetify]"]
        docs[("docs/examples.md, docs/components.md [generated]")]
        dist[("dist-demo/ [built demo, git-ignored]")]
    end
    tests -->|"imports"| src
    e2e -->|"drives the demo at phone width"| demo
    demo -->|"imports as @evocaslab/ui"| src
    demo -->|"imports"| vite
    tests -.->|"[test] every export has a page, and the docs equal the examples"| demo
    demo -->|"generates (just demo-docs)"| docs
    demo -->|"builds (just demo-build)"| dist
    classDef service fill:#D9EAF3,stroke:#0072B2,stroke-width:2px,color:#1B1F24
    classDef store fill:#E0ECE0,stroke:#2E7D32,stroke-width:2px,color:#1B1F24
    class src,vite,tests,e2e,demo service
    class docs,dist store
```

| Container | Responsibility |
| --- | --- |
| `src/` | components, composables and the public API in `index.ts` |
| `src/vite/` | the second public entry `@evocaslab/ui/vite` (`buildInfo.js` plus `.d.ts` types, plain JavaScript because Node will not load TypeScript from node_modules: version, commit and `-dirty` stamp for a consumer's Vite build) |
| `tests/` | behavior and built-in practice tests |
| `e2e/` | Playwright spec of the demo at phone width |
| `demo/` | one page per export with live examples |

## Codemap

- `src/`: the shipped package; `index.ts` is the public API. Knows nothing of the demo or the tests.
- `src/map/`: the separate entry `@evocaslab/ui/map` (`index.ts` exports `UiMap` and `UiPointPicker`; the Leaflet
  setup, the dark-page watcher and `map.css`). Only this entry imports `leaflet`, an optional peer.
- `src/nav/`: the app-shell navigation logic (`navDefinition.ts`: definition types, permission filter, the
  subtree/query/`activeFor` matcher; `rail.ts`: the v1 rail mode, `localStorage` key `ui.rail.<key>.v1`, and the mode names) and `nav.css`; `UiNav` and `UiNavDrawer` are the components over it.
- `src/shell/`: logic of the app-shell pieces beyond navigation: `shellText.ts` (texts over English defaults), `shellPrefs.ts` (the shell preferences, menu mode and side: `ShellPrefsStore`, default `localStorage` key `ui.shell.<key>.v2`, the v1 key read once; an app passes its own store to keep them per user), `version.ts`
  (update polling, changelog parser, "what's new" memory in versioned `localStorage` key `ui.whatsnew.v1.*`),
  `toasts.ts` and `confirm.ts` (queues that the `UiToastHost` / `UiConfirmHost` components show; one shared instance
  each, private ones through `createToasts` / `createConfirm`), `useOnline.ts`, `clipboard.ts`, `relativeTime.ts`,
  `versionDate.ts` (a version's date with zone name and age), `autoRefresh.ts` (versioned `localStorage` key `ui.refresh.<screen>.v1`, guarded) and `shell.css`. The components
  (`UiBrand`, `UiVersionInfo`, `UiUpdatePrompt`, `UiWhatsNew`, `UiConfirmDialog`, `UiToastHost`, `UiErrorPage`,
  `UiOfflineBanner`, `UiCopyButton`, `UiRelativeTime`, `UiRecoveryCodes`, `UiRefreshButton`, `UiStatCard`, `UiQuadrantBoard`, `UiSummaryChips`, `UiBusyOverlay`, `UiNewPasswordField`, `UiErrorSnack`, `UiTotpSetup`, `UiServerOlderNotice`, `UiCredentialList`, `UiPasskeyEnrolButton`, `UiPasskeySignInButton`, `UiReadinessNotice`, `UiSelectionBar`, `UiAvatar`, `UiLoadSection`, `UiListPager`, the date/colour fields, the form/details/about dialogs, `UiAuthCard` and the standalone list parts) sit in `src/`; the confirm dialog and `UiStepUpDialog` (via `UiFormDialog`) sit on `MovableDialog` (Vuetify).
- `src/pages/`: the app-shell page logic (`pageHeader.ts`: header types, versioned `localStorage` memory of a closed
  help panel under `ui.pagehelp.v1.*`, `usePageTitle`; `pageText.ts`: texts over English defaults, `uiPageConfigKey`),
  `pages.css` (over `src/static/pages.css`), `settingsCard.css`, and the private `PageFrame` (header, toolbar, ready content) and `PageStates` (loading skeleton from the
  list components, empty, error, gone) that `UiPageHeader` and the five `UiPage*` templates are built on.
- `src/credentials/` (`credentials.ts`: sign-in method types and the last-way-in rule behind `UiCredentialList`, plus
  `credentials.css`) and `src/files/` (`fileRules.ts`: size and type checks behind `UiFileInput`, plus `fileInput.css`).
- `src/signIn/`: the private steps of `UiSignInFlow` (password, second step, enrolment), the call types (`SignInApi`) and
  `createStepUp`, whose pending request `UiStepUpHost` answers. The flow keeps its step and the pending token in memory
  only.
- `src/vite/`: the second public entry `@evocaslab/ui/vite` (`index.js`, `buildInfo.js`, with `.d.ts` types); build-time code, not imported by components.
- `src/tokens.css`, `src/tokens.json`, `src/base.css`: the token and base entries. The first two, and
  `src/static/tokens.css`, are generated by `scripts/release/build_tokens.mjs` from `brand/generated/tokens.json` (plus
  its scale and look tables); `base.css` imports `tokens.css` and nothing else.
- `src/activity/`: the activity log store (`activityLog.ts`, an in-memory list, nothing persisted), labels, status bar
  types, icons and `activity.css` behind `UiActivityLog` and `UiStatusBar`; `index.ts` is the public entry
  `@evocaslab/ui/activity` for apps without Vuetify or vue-router (also exports tabs, the about panel, load section,
  error snack, toast queue and copy button), and
  `tests/activityEntry.test.ts` keeps its import graph free of both.
- `src/theme/`, `src/locale/`: the app-shell theme and language state. `theme.ts` (preference, resolve, apply
  `data-theme`/`color-scheme`, `themeInitScript` for the inline head script, `useTheme` with `matchMedia` and optional
  `save`/`load` callbacks) and `locale.ts` (`pickLocale`, `useLocale`, sets `<html lang>`); versioned `localStorage` keys
  `ui.theme.v1` and `ui.locale.v1`, every access guarded. `UiThemeSwitch` and `UiLanguageSwitch` are the components.
- `src/dialogs/`, `src/forms/`, `src/lists/`: logic behind the dialog, form and list components and composables.
  `src/lists/` also holds the list engine: `useList` composes `useUrlState` (query in the URL), `createSelection`,
  `useSavedViews` and `useListPrefs` (versioned `localStorage` keys `ui.list.*`, every access guarded; prefs equal to
  the defaults remove their key; an app may pass its own per-user `viewsStore` and `prefsStore` instead) and `useListRefresh` (optional auto-refresh timer, stale and refreshing markers); the
  data source and its refetch stay the app's (it passes refs and a `refresh` function in). `src/dashboard/`
  (`useDashboard`) keeps saved dashboards through the same entry rules (`lists/savedEntries.ts`), in `localStorage` keys
  `ui.dashboard.*` or the app's `store`. A dashboard with `controls` also keeps its state in the URL query (`d`,
  `d.period`, `d.cmp`) when the app has vue-router. The keyboard state is in
  memory only: the focused row (`focusIndex`) and whether the shortcut list is open (`helpOpen`).
  Export (`listExport.ts`, `exportJobs.ts`, `UiListExport`): up to the inline limit (or a selection) the frozen query is
  paged through the app's `fetchPage`/`fetchAll` and built into a CSV here; a larger one is a server job through the
  app's `exportAdapter` (estimate, start, status polled 1/2/5/10 s while the tab is visible, cancel). Job states
  queued, running, done, failed, cancelled, expired; the recent jobs are kept per list in `localStorage` key
  `ui.list.exports.v1.<list id>` (or the app's `exportStore`), so a reload resumes polling.
  `UiListToolbar`, `UiListView`, `UiListPaging`, `UiListDashboard`, `UiListWidget` and `UiListState` render that `list` (plain HTML + `lists.css`,
  no Vuetify); their strings come from `useListText` (`uiListConfigKey`).
  `useListWidget` gives `UiListWidget` the top rows of a list from the same definition; it shares the definition and
  query functions with `useList` but not `useList` itself, the address or any stored preference. `UiStatCard` takes
  the same view to show its total and link to the page.
  `defineRecord` (`record.ts`) compiles the fields of a thing to a list definition and keeps them for `UiRecordFacts`;
  `serverList` runs the app's `fetch` for a `useList` (one request at a time, nothing stored). The engine knows neither.
  `UiListSkeleton` is the loading shape inside `UiListState`; `UiLogoLoader` is standalone (logo via slot).
- `tests/`: Vitest (jsdom) tests per area plus `demo.test.ts`; Python tests only for the repo's own scripts.
- `e2e/`: Playwright specs (`phone-width.spec.ts`, `list-phone.spec.ts`, the visual and axe specs) and their warm-up;
  run against the demo.
- `demo/`: visual demo (`just demo`, `just demo-build`), also the public docs site (`.github/workflows/pages.yml`); `registry.ts` lists the pages, `examples/` holds the
  live examples that are also the documented snippets. Not in `package.json` `files`.
- `docs/examples.md`: generated from the examples (`just demo-docs`), never edited by hand.

## Invariants

- Every runtime export of `src/index.ts` has a demo page and an example file (`tests/demo.test.ts`).
- `docs/examples.md` equals the example files (same test), so snippets cannot drift from the demo.
- `vue`, `vuetify` and `vue-router` stay peer dependencies; the demo's own tooling (vite, @mdi/font) is dev-only.
- The demo is not shipped: `package.json` `files` lists `src`, `skills`, `DESIGN.md`, `CHANGELOG.md` and only the
  consumer-facing files of `docs/`, each by name.

## Not drawn, and why

- No generated view: the export map would restate `src/index.ts`, which `tests/demo.test.ts` already pins to the demo
  pages and `docs/components.md`.
- No flow diagram: the update check and "what's new" is one polling composable (`src/shell/version.ts`) with no
  second system of its own; the consumer's server version endpoint is the consumer's.
- No state diagram of the shell: rail mode, toasts, confirm queues and the update check are plain refs and arrays, not
  state machines with named transitions.

## Sign-in steps

```mermaid
stateDiagram-v2
    accTitle: Sign-in steps
    accDescr: UiSignInFlow starts at the password. It goes to a second step or to the first enrolment, then to recovery codes when the app returns any, then reports done. An expired or restarted sign-in returns to the password.
    [*] --> password
    password --> second: factor needed
    password --> enrol: no factor yet
    password --> codes: signed in with codes
    password --> [*]: signed in
    second --> [*]: proven
    second --> codes: proven with codes
    enrol --> codes: enrolled with codes
    enrol --> [*]: enrolled
    second --> password: expired or start again
    enrol --> password: expired or start again
    codes --> [*]: codes kept
```
