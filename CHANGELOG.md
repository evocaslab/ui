# Changelog

All notable changes to this library. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions: [SemVer](https://semver.org/) (breaking = major, minor while `0.x`).
Every major version carries a __Migration__ line: what a consumer changes to upgrade.

## [Unreleased]

### Added

- `provideUiText(text, app?)`: every text of the kit through one call, by group (`shell`, `list`, `page`, `dialog`,
  `locale`, `theme`, `themePanel`, `appearance`, `parts`); a ref or a getter changes the language of mounted components.
  `UI_TEXT_UK` is the whole Ukrainian set, dialogs, theme and language switch included. The fixed English words of
  `UiLogoLoader`, `UiStatusBar`, `UiListDetail`, `UiChipFilter`, `UiHotkeyHelp`, `UiSetAsStartPage`,
  `UiStartPageSetting` and `UiSlideDeck`, the labels of `UiRunSteps` and `UiActivityLog`, `UiChart`, `UiDiagram` and
  `UiAppearancePanel`, and the column width field of the view menu now come from it; their props still win.
  __Migration__: none needed, the single keys keep working; `provideUiText(UI_TEXT_UK, app)` replaces them all.
- `docs/components.index.json` (under 20 KB, shipped in the package): the job of every component by family, and which
  need `vuetify`, `vue-router` or `leaflet` or are experimental. `docs/components.json` records gain `requires`,
  `status`, `since` and `family`, and `docs/components.md` shows status and needs. Parts that need Vuetify are now
  listed as such; the guide no longer says every component works without it.
- [docs/lifecycle.md](docs/lifecycle.md): how a shared part is proposed, tried, released, deprecated and removed. A
  release prints the parts no app uses and the experiments past their end date.

- Every field takes the same props with the same meaning, from one exported type `UiFieldProps<T>`: `label`, `hint`,
  `error`, `errors`, `invalid`, `rules` and `validateOn`; every field exposes `validate()` and `resetValidation()`. New
  on `UiColorField`, `UiIconField` and `UiTagsField` (`errors`, `invalid`, `rules`, `validateOn`; `hint` on the first
  two), on `UiNewPasswordField`, and on `UiAddressSearch`, which also takes `disabled`, `readonly` and `required`.
  Fixed on the way: `UiTimeField`, `UiDateTimeField` and `UiQuantityField` ignored `invalid`; both parts of a split
  `UiDateTimeField` are marked wrong; `UiNewPasswordField` keeps the caller's `aria-describedby`.
  __Migration__: attributes on `UiAddressSearch` other than `class` and `style` now go to its `<input>`, not to the root
  element.
- Tap twins (WCAG 2.5.7) for `UiDragHandle` (move buttons: first, up, down, last), `UiSplit` (narrow, reset, widen)
  and column resizing in `UiListView` (narrow, auto, widen); Escape or a tap outside closes them and returns focus.
- `UiRelativeTime`: optional `focusable` prop (default `true`) so rows can opt a timestamp out of the Tab order when
  needed; `UiDataTable` now also roves `time.ui-time` into one Tab stop per table.
- A brand kit sets corners and density too: `--kit-radius-control`, `--kit-radius-card`, `--kit-radius-chip`,
  `--kit-control-height` (never under 44 px) and `--kit-row-height` on `:root`, all optional; a kit without them looks
  as before. What a kit may and may not set: `docs/usage.md`. The "Use your brand" page shows one list screen in three
  kits. The list's toolbar controls and framed groups now follow `--ui-button-radius` and `--ui-card-radius`.
- `brandContrastProblems` also checks a kit's success and warning colours (3:1) and the dark colours of a kit that
  switches by `prefers-color-scheme` alone. __Migration__: a kit test can now fail on those; change the colour.
- `@evocaslab/ui/lint`: `no-own-control` also reports native `<table>` and `<dialog>` and names the kit parts to use
  instead (`UiDataTable` / `UiListView`, `UiFormDialog` / `UiConfirmDialog` / `UiNativeConfirmDialog`).
- `@evocaslab/ui/lint`: new rule `no-local-twin` reports a local `.vue` component or function (in `.vue`, `.ts`, `.js`)
  with the same name as a `@evocaslab/ui` export unless the file imports the kit or gives a `look-ok: why` reason.
  Exported helper `kitExports()` reads the runtime export names from `src/index.ts`.
- `@evocaslab/ui/activity` also exports the Vuetify-free buttons and fields (`UiActionButton`, `UiIconButton`,
  `UiTextField`, `UiPasswordField`, `UiSelectField`, `UiCheckboxField`, `UiNumberField`, `UiDateField`,
  `UiTimeField`, `UiFieldRule`, `UiSelectOption`), documented in `docs/usage.md`.
- `useSectionLoad(query, key, { seed?, keyOf? })` and `usePageLoad(sections)` (`src/shell/loadState.ts`): derive honest section loading states (`fresh`, `seed`, `previous`, `pending`, `failed`), keep `data` undefined while `previous` (old rows are read via `previousData`), emit one announcement per switch, and gate write controls with `canWrite`. Typed by shape with no query library dependency.
- `UiLoadSection` accepts `load` from `useSectionLoad`: marks `previous` data `inert` and `aria-busy="true"`, and keeps fresh data on screen with one quiet status line and Retry when a refresh fails.
- `UiListState` delays the `reloading` busy overlay by 300 ms so fast refreshes never flash.
- `queryStatus` also takes `{ empty, hasData }` as its third argument, to keep good data on screen (`"ready"`) when a refresh fails or runs.
- `@evocaslab/ui/testing` adds `gateRequests()`, `expectNoStale()`, and `staleTextFindings()` for testing out-of-order responses and unmarked stale text.
- `@evocaslab/ui/lint` adds `no-unchecked-previous-data` to flag `.previousData` reads that lack `isPrevious`, `isPlaceholderData`, `UiLoadSection`, `inert`, or `aria-busy`.

- `definition.controls` gives `<UiDashboard>` one period and comparison for all widgets: the date filter's presets or
  chosen dates, and "compare with the previous period" (the same number of days just before). Every slot gets `period`
  (`token`, `from`, `to`, `compare`). With vue-router they are in the address (`?d=<name>&d.period=…&d.cmp=prev|none`,
  only what differs; other keys stay), and saved dashboards keep them. Without `controls` nothing changes. New types
  `DashboardControlsDefinition`, `DashboardControls`, `DashboardPeriod` and `DashboardCompare`; `Dashboard` gains
  `ready`, `controls` and `storedControls`. Shell text keys `dashboardPeriod`, `dashboardCompare`,
  `dashboardComparedWith` and `dashboardNoSuchName` (en, uk). __Migration__: an app with its own full `ShellText` adds
  them.

- `useDashboard` with `<UiDashboard :dashboard>`: a person edits a dashboard on the page (Earlier, Later, size, Hide,
  Add, Reset, Cancel, Save, all without dragging) and it is saved in the browser or in the app's store
  (`browserDashboardStore`, the shape of a saved-views store).
- Saved dashboards in the saved views' menu: open one or the app's own (always first), set the default, remove after a
  confirm, and "Save as" a new name. `Dashboard` gains `saveAs`, `defaultName`, `setDefault`, `remove` and `readOnly`.
  Shell text keys `dashboardSaved`, `dashboardSavedList`, `dashboardStandard`, `dashboardSharedBy`,
  `dashboardIsDefault`, `dashboardSetDefault`, `dashboardDefaultMoved`, `dashboardRemove`, `dashboardConfirmRemove`,
  `dashboardRemoveYes`, `dashboardSaveAs`, `dashboardName`, `dashboardSubmit` and `dashboardReadOnly` (en, uk).
  __Migration__: an app with its own full `ShellText` adds them.
- `UiListWidget` takes a list: `:list` from the new `useListWidget(definition, { query, top, source, refresh })` shows the
  top rows of a list on a dashboard from the same `defineList` as its full page (5 rows, 10 at most, 0 for only the
  count), the total for the filter, and with `:to` one link that opens the page with the same filter and sort. Loading
  keeps the height of the rows, an error stays in the widget with Retry, and after a failed refresh the old rows stay
  with their time. `navigate` takes a plain click on a row. Without `list` the box works as before.
- `defineList`: `widget: { columns }` picks the fields of a widget's row (3 at most).
- List text keys `widgetEmpty`, `widgetTotal`, `widgetViewAll`, `widgetViewList`, `widgetUpdated` and `widgetNotUpdated`
  (en, uk, ru). __Migration__: an app with its own full `ListText` adds them.
- `defineRecord`: describe a thing once. Each field has its label, `kind` (`date`, `count`, `tags`), `options`, `tone`,
  `sort`, `filter` and `edit`, and the result is a list definition that `useList`, `useClientList` and `useListWidget`
  take. An unknown field, filter or sort key does not compile. Lists made with `defineList` stay as they are.
- `<UiRecordFacts :record :row :fields?>` shows the same fields on a detail page and edits them in place, with Undo;
  `saved` tells the page to load the record again.
- `serverList(record, { fetch })`: a list over a server. `fetch` gets the search, filters, date ranges as days, sort and
  limit with an `offset` (answer `rows` and `total`) or, with `paging: "cursor"`, a `cursor` (answer `rows` and `next`).
  It aborts the request before, keeps the rows while the next ones load, and loads again after an edit in place.

### Deprecated

- `UiListDashboard`: use `UiDashboard`. It works as before until the next major version.

### Fixed

- Touch screens (`pointer: coarse`): list controls, chips, inline edit buttons, filter rows, `--ui-list-control-h`
  and the column resize handle are now at least 44 px.
- Forced colours (`forced-colors: active`): selected and active list rows draw outlines, search matches paint
  `Mark` / `MarkText`, included facet options and pressed toolbar/default-star/stat buttons paint `SelectedItem` /
  `SelectedItemText`.
- `UiListView`: Enter on a focused row now emits `open` as well as `rowClick`.
- `UiListWidget` names a yes/no filter without a stray colon after it.
- `@evocaslab/ui/layers.css`: the order of the cascade layers, with `app-base` for an app's own element rules, so they
  no longer repaint the library's buttons and fields. A property outside the usual paint that a part does not declare
  (`margin`, `width`, `outline`) is still the element rule's. How to write global CSS: `docs/global-css.md`. To turn it
  on:
  1. Import `@evocaslab/ui/layers.css` first, before Vuetify's styles and every other stylesheet.
  2. Run the look lint with `--fix` (`docs/look-lint.md`): it moves element rules into `@layer app-base`.
  3. Run the page walk: `repainted` names any rule still painting over a part, with its selector.
- The page walk (`@evocaslab/ui/testing/page-walk`) reports `repainted`: a library control whose colours an element rule
  outside every layer has changed. __Migration__: an app with such a rule now fails its walk: import `layers.css` first
  and put the rule in `@layer app-base`.

### Changed

- `UiListView`, `UiViewMenu`, `UiListSkeleton` and `lists.css`: added the `rows` layout (hairlines, no box per row,
  44 px one-line and 56 px two-line rows, muted secondary line, quiet row actions, optional `row` slot, exported
  `rowsLayout` helper; `defaultListLayouts` stays `[tableLayout, cardsLayout]`). On a phone or box narrower than
  600 px, `table` now falls back to `rows` instead of `cards` (unless `phoneCards: false`); there several row actions
  become one menu. An app that fills the `card` slot and not `row` keeps its cards. `UiPageList` passes `row` on.
  __Migration__: tests or styles targeting `.ui-list__card` on a narrow `table` list should expect `.ui-list__rows`
  / `.ui-list__line` (`data-layout="rows"`). To show your own content in the rows, fill the `row` slot.
- `src/lists/lists.css`: consolidated borders into two roles (`--ui-list-border` and `--ui-list-border-strong`),
  replaced literal `border-radius` lengths with `--ui-*-radius` tokens, replaced opacity on secondary text with
  `var(--ui-muted, CanvasText)`, and set interactive row targets to 32 px minimum for fine pointers and 44 px for
  coarse pointers (`@media (pointer: coarse)`).
- `@evocaslab/ui/lint` is stricter. `no-app-wide-style` also reports element rules such as `button:not(.v-btn)`,
  `input[type="checkbox"]` or `nav a`, passes a rule inside any cascade layer, and `--fix` moves an element rule into
  `@layer app-base`. `no-kit-override` reports every rule on a `.ui-*` class that sets more than variables, not only
  `!important`. __Migration__: import `@evocaslab/ui/layers.css` first, run the lint with `--fix` and look at the pages;
  replace rules on `.ui-*` by variables or props, or record the old findings with `--suppress-all`.
- Look lint: a finding about painting over a part of the library names the allowed way (brand token, the part's
  variable, prop or slot, library task), and keeping such a rule needs `look-ok` with a reason and that task's id
  (`B-260101-slug` or `ui#12`). `eslint-disable` comments do nothing in `lookConfig`. __Migration__: add the task id to
  such excuses, and turn `eslint-disable` comments for the look rules into `look-ok`.
- `UiSignInFlow`: passkey autofill in the account name field (`autocomplete="username webauthn"` with WebAuthn
  conditional mediation), cancelled cleanly when the user submits a password, clicks the passkey button, or leaves the
  step. The passkey button stays as before, and autofill is offered again after a refused or cancelled attempt. The
  app's `passkey.options` is now called each time the password step shows (one server challenge per view; a server
  error there stays quiet).
- Shared account forms (`UiSignInFlow`, `UiChangePasswordForm`, `UiNewPasswordField`, `UiTotpSetup`, `UiStepUpDialog`)
  now use fixed `id` and `name` attributes alongside their `autocomplete` tokens instead of generated `ui-field-*` ids.
  A `UiNewPasswordField` or `UiTotpSetup` used on its own keeps a unique id (pass `id` or the new `code-id` to fix it).

## [0.92.1] - 2027-01-02

### Changed

- The filters, columns, "View", user menu and command palette panels look finished like the saved views menu, with no
  app CSS: choices and column rows line up, the layout controls of the compact "View" menu are rows, the user menu's
  buttons are quiet and its versions stand in two columns, and a palette row on a phone centres its words beside the
  icon.
- Escape closes an open column chooser and gives the focus back to its button, before it closes a menu around it.

### Fixed

- `UiChart` and `<ui-chart>`: the hover box is whole on every point. It keeps its natural width near the right edge and
  stays inside the plot under a tall bar, and the browser's own tooltip no longer covers it (the chart keeps its name
  in `aria-label`; a shaded band's word shows in the same box). `renderChart` takes `interactive: true` for a chart that
  draws its own box; the default SVG is unchanged. `chart/core` also exports `placeTip`.
- A diagram's step-through starts at the boxes marked `atlas-initial` only, not also at the boxes no line points to, in
  `UiDiagram` and the static `<ui-diagram>`.

## [0.92.0] - 2027-01-02

### Added

- `UiSparkline`: a small trend line for a `UiStatCard` caption, with gaps for missing values and a hidden data table.
  __Migration__: an app with its own full `ShellText` adds `sparklineNoData`.
- `UiDashboard`: a dashboard drawn from a list of widgets and a saved layout of ids and sizes, with rows that always
  fill the width. __Migration__: an app with its own full `ShellText` adds `dashboardUnknown`.
- `UiChart` and the chart core: `stacked-bar` and `stacked-area` kinds, `spec.unfinished` (today, shaded and named) and
  `spec.x.every: "day"` (a day without a row is "no data"); `labels.noData` and `labels.unfinished`.
- Pinned pages wired in one call: `usePinnedPages({ pins, nav, lists, can })` gives `UiAppShell` its new `pinned` prop
  (a "Pinned pages" group at the top of the menu, with rename, reorder and unpin; absent without pins) and one "go to"
  command per pin for `UiCommandPalette`, with the menu entry's icon and group colour. A view pin opens its list on that saved view (URL key `ov`).
- `UiPageList`: `pins` lets the user pin a saved view, and `pin` (the page's menu entry id) puts a pin button in the
  page heading.
- `UiPinnedLinks`: `group` (the menu's vertical list under a heading) and `navigate` (a plain click goes to the router).
- List text keys `pinPage` and `unpinPage` (en, uk, ru). __Migration__: an app with its own full `ListText` adds them.
- Guide: [add pins and saved views to your app](docs/guides/pins-and-views.md).
- Guide: [a whole list screen with no CSS of your own](docs/guides/list-screen.md), with the short list of what an app
  sets; the live example is `#/full/list`.
- List text keys `saveFiltersOnly` and `savePinned` (en, uk, ru). __Migration__: an app with its own full `ListText`
  adds them.

### Changed

- The saved views menu is a plain list: the name applies a view, a check marks the current one (`aria-current`), and
  star, pin and remove line up at the row's end (shown on hover and focus, always on a touch screen). Views others share
  stand under "Shared by <owner>". It opens as a floating panel, in place inside the compact "View" menu and on a phone.
- "Save current view" is one button that opens the name field, with "Only search and filters" and "Pin this view" as
  choices and one main button. Escape closes the field first, then the menu. __Migration__: an app's browser test that
  filled the name field presses "Save current view" first; `[data-save-filter]` and `[data-save-pin]` are checkboxes.
- List toolbar: buttons are quiet (a soft fill), a border means a field, and a button that opens a menu has a chevron.
  `--ui-list-control-h` is set on `:root`, so an app changes it once, and a saved views menu used alone follows it.
- Charts no longer bridge or hide a blank value: a line breaks there, the table says "no data", a category without
  values keeps its place, and a bar chart marks the empty column.
- Removing a saved view (in the views menu or in "Manage views") removes its pin too; Undo brings both back, the pin
  with its own name and place.
- The saved views menu has one row per view (the name, then the star, pin and remove buttons at one height), no list
  bullets, an even gap in the save form and one left edge.
- `UiPinnedLinks` checks its pins again when it gets a new `isAccessible` function.
- `UiListView`: a table's row controls (checkboxes, details buttons, row links, edit buttons and actions menus) now
  share one roving Tab stop per table instead of one or two stops per row. Left and Right move between row controls,
  Home and End jump to the first and last of the rows drawn, Tab leaves the table directly for the paging controls, and
  `j`/`k`/`x`/`Enter` work as before.

### Fixed

- A page header whose only action is the pin button (`UiPageList` with `pin`) keeps it on the title's row on a phone.

## [0.91.0] - 2027-01-02

### Added

- `brand/generated/DESIGN.md` in the package: the brand's colour and type tokens, voice and do's and don'ts for coding
  agents, generated from `brand/brand.yaml`; `DESIGN.md` links to it.
- `Command` takes an optional `icon` (an SVG path) and `color` (the menu's group colours): `UiCommandPalette` draws the
  icon before the label, and `builtinCommands` gives each go-to command its entry's icon and group colour.
- `UiAuthCard` slot `after`: other buttons under the form, outside it.

### Fixed

- `UiPageForm`, `UiPageDetail`, `UiPageReading`, `UiPageSettings`, `UiPageDashboard`, `UiPageList`, `UiListView` and
  `UiZoomBox`: a slot that appears after the first render (`<template v-if="loaded" #actions>`) is now shown.
- `UiNav`: a long label in an open group no longer runs past its highlight. Entry and group labels wrap to two lines,
  then end with "…", and a cut label shows its full text in a tooltip on hover and focus.
- `UiCommandPalette`: the focused search field shows one frame instead of two, End and Home follow the rows on screen,
  and the list scrolls to the highlighted row.
- Sign-in with a password manager's automatic fill and submit: a submit reads what the fields really show (also with no
  `input` event, in the same tick), and a native `form.submit()` on `UiAuthCard` or `UiTotpSetup` no longer loads the
  page again with the values in the address; where the browser has the Navigation API it submits the form. "Start
  again" and the passkey button are outside the form, so an automatic click cannot pick them.
- `UiNav`: the focus ring on the current menu entry (`aria-current="page"`) no longer falls back to `currentColor`
  (`on-primary`) when `tokens.css` and `brand.css` are not loaded. It falls back to `--color-focus`, then `--ui-focus`,
  then `--ui-primary`, then `CanvasText`, and `focus.css` now defaults `--focus-ring` to
  `var(--color-focus, var(--ui-focus, currentColor))` so an app's `--color-focus` and `--focus-ring` still apply.

### Added

- `UiAuthCard` slot `after`: other buttons under the form, outside it.

### Changed

- `UiAuthCard`: while not `valid` the primary button is `aria-disabled` and looks off, but is not natively `disabled`
  (a click still submits nothing once checked). A test that expected the `disabled` attribute reads `aria-disabled`.
- `UiSignInFlow`: "Sign in with a passkey" and "Start again" now stand below the primary button.
- `UiNav`: the current menu entry (`aria-current="page"`) is now coloured with the theme's `primary` and `on-primary`
  roles instead of a grey tint, keeps its fill on hover, moves its focus ring outside, and matches its icon and badge
  text to the primary pair so it stays readable in every preset and custom theme.

### Added

- Shell menu: the current entry in the theme's main colour
- UiNav: focus ring on the current entry is white on white without tokens.css or brand.css

### Fixed

- long menu labels wrap and get a tooltip; palette commands take an icon and a colour
- Sign-in works with a password manager's automatic fill and submit.

## [0.90.0] - 2027-01-02

### Fixed

- `UiListDetail`: opening the item that is already open (Enter on the row the pane follows) now moves focus to its
  heading, and so does switching items after a direct link.
- `UiDiagram`: a picture the app replaces after mounting is taken up again instead of throwing.
- `UiCommandPalette`: on a phone (480 px and below) an option is compact again; its label no longer takes 8rem of
  height. An app's own `.ui-palette__label` override for this can be removed.

### Added

- `UiShortcutsHelp` also lists the keys of each `UiListView` (under its label) and chart (under its title) on the page;
  `ShortcutRegistry` gained `hints` and `hint()` for keys a component handles itself, and chart shell texts
  `chartMovePoints`, `chartEndPoints`, `chartHidePoint` and `chartPan`. Its "single keys" switch now also stops the
  list's `/`, `j`, `k`, `x` and `?` and the chart's `f`, `0`, `+` and `-`; Enter, Escape, arrows and Ctrl/Cmd+A stay.
- `ListDefinition.rowHref`: `UiListView` renders a row's primary cell as a real `<a :href="...">` in table, card and
  board layouts so Ctrl/Cmd+click, middle-click and the browser menu open the item in a new tab (a plain click emits
  `row-click` without reloading; Ctrl/Cmd+click elsewhere on the row opens the same address in a new tab).
- `UiListView`: Enter on a focused row now also sets `activeId` for a side pane.
- `UiListView`: cards (a phone, a narrow pane, the list beside a map or calendar) draw 200 rows, and a "Show 200 more"
  button adds the next 200, so a long list stays fast; a new text key `showMore`.
- `UiListDetail`: `open(id, { focus: false })` updates the open item without moving focus out of the list (and exposes
  `open` and `close`), used by `#/full/listdetail` so `j`/`k` moves the row and the detail pane follows after 150 ms.
- `UiMap` (`@evocaslab/ui/map`): `points`, `selected`, `cell-size`, and `max-markers` props with `select` and
  `select-group` events, grouping points in Web Mercator grid cells so 5,000 points draw at most 400 markers.
- Demo site: whole-page list-and-map example at `#/full/listmap` with 5,000 points kept in step with the list.
- `@evocaslab/ui/layouts`: `UiListDetail`, list and detail that share one address per item (two views on a phone, two
  panes side by side when both fit). Opening pushes the first item and replaces the next so one Back returns to the
  list; closing emits `back` for list opens or returns to the list after a direct link; Escape closes the pane and
  restores focus to the opener.
- `UiPageHeader` and `UiPageDetail`: optional `headingLevel` (`1` or `2`) so a detail pane beside a list renders an
  `h2` and the page keeps one `h1`.
- Demo site: whole-page list-and-detail example at `#/full/listdetail`.
- `ListColumn.fromWidth`: a table column that shows only when the list's own box is at least that wide (cards show it at
  any width).
- `UiSplit` `single`: no side pane for now; the main pane takes the room and keeps its state.

### Changed

- `UiListView` reads its own box, not the window: in a box narrower than 600 px a table shows as cards, with the sort
  control in the View menu. Map, calendar and pane views use `UiSplit`: side by side only when both fit (784 px), with a
  separator whose size is remembered, and the side stays in view while the rows scroll.
  __Migration:__ a list in a narrow panel on a wide window now shows cards and tabs (`phoneCards: false` keeps the
  table). CSS that targets `.ui-list > .ui-list__pane` or `.ui-list > .ui-list__side` needs a descendant selector, since
  both now sit inside `.ui-split`; under a sticky bar set `--ui-list-side-top` to its height.

## [0.89.0] - 2027-01-02

### Added

- `@evocaslab/ui/look.css`: one set of text sizes and gaps for every app (heading sizes by level, no heading or
  paragraph margins, `ui-text-*`, `ui-titled`, `ui-fields`, `ui-sections`).
- Look lint: `no-dropped-text-class` fails on the text classes Vuetify 4 dropped (`text-h6`, `text-body-2`, ...), also
  in `.ts` and `.js`. __Migration:__ replace them with the `ui-text-*` classes, or suppress the old count as
  docs/look-lint.md shows; an app on Vuetify 3 passes `vuetify: 3`.
- Demo site: whole-page examples without the demo frame, first a list page at `#/full/list`.
- `@evocaslab/ui/layouts`: `UiSplit`, two panes side by side only when both fit their own box, with a separator that
  is dragged or moved by keys and a size kept by `persistKey`; `useRoom`, the width of a box.
- Demo site: a whole-page dashboard at `#/full/dashboard`: one column on a phone, the full width on a wide screen,
  charts over two columns.

## [0.88.0] - 2027-01-01

### Added

- Own picture (`file:<id>`): `UiIconField` emits the picked file, `UiEntityMark` draws it through `fileUrl`.
  `UiTagsField` (also `tags` in `UiEntityFields`): chips with suggestions, and new tags when allowed.

## [0.87.0] - 2027-01-01

### Added

- `UiEntityFields`: name, description, icon and colour of an entity in one group with a live preview.
  `UiIconField`: an app's icons (searchable) or an emoji, or no icon; stores `static:<name>` or `emoji:<emoji>`.
  `UiEntityMark`: the icon, emoji or first letter on the colour.

### Changed

- Licence: code is now `MIT OR Apache-2.0` (at your option; `LICENSE-MIT`, `LICENSE-APACHE`), the copyright holder is
  EvoCASLab, the name and logo terms are in `TRADEMARKS.md`, and `reuse lint` runs as a hook. Earlier releases keep
  the MIT licence they were published under.

### Fixed

- `UiColorField`: a hex code typed wrong now blocks the form's submit (it showed an error but a save stored the old
  colour) and emits `update:invalid`.
- `UiDiagram` and `ui-diagram`: an atlas C4 trunk with several targets (`data-to="b c"`) now lights them in the path
  highlight, counts them in the steps and follows them with the arrow keys.

## [0.86.0] - 2027-01-01

### Added

- `UiRunSteps`: the steps of a run as a list, with each state as a word and an icon, duration, time, input, output,
  cause and branch in place, and a Retry that first names the finished steps that will not run again. `formatTime`
  writes the times on an app's own clock.
- `UiSecurityPanel`: each card heading carries an icon by default (`UI_ICONS` `security`, and the new `devices`
  and `key`); `uiIconsKey` swaps or hides one.
- `UiPageSettings`: a section takes an `icon` (an MDI path), drawn in the "On this page" list and on its heading.
- `UiSettingsCard` takes an `icon` (an MDI path) for its section heading.
- In development, `UiTabs` warns once about tabs without an icon, as `UiNav` does for menu entries.
- `UiSecurityPanel`: `show-factors` and `show-recovery` leave those cards out (as `show-sessions` does); `before` and
  `after` slots hold the app's own blocks around the cards; `confirm-codes-saved` adds "I saved the codes" under fresh
  recovery codes and emits `codes-saved`.
- `UiIcon`: one outline icon of an app's own path set, by `path` or by a `name` of the set provided with
  `uiIconSetKey`; `size`, `stroke`, and `label` when the icon alone carries the meaning.
- `UiComboboxField` finds its options on a server: `search(query, signal)` with `search-delay` (250 ms). An overtaken
  call is aborted; loading, no matches and a failure with a retry are shown and announced; the chosen title stays.
  Type `UiComboboxSearch`. Without `search`, `options` is a list as before.
- `UiComboboxField`: `clearable` adds a button that clears the field, for a phone or a mouse.
- The icons of the action buttons and `UiTabs` can be outlines: `--ui-icon-fill`, `--ui-icon-stroke` and
  `--ui-icon-stroke-width`. With none set they are filled, as before. CSS that only restyled `.ui-action__icon` or
  `.ui-tabs__icon` can go.

### Changed

- Floating panels and sticky table cells take the theme's surface and ink (`--ui-surface`, `--ui-ink` or
  `--ui-on-surface`) instead of the browser's own: toasts and their history, the user menu, the filters, columns and
  compact toolbar menus, the shortcut list, `UiHotkeyHelp`, the navigation drawer and the busy cover. The refresh
  interval choice takes `--ui-field-bg` and `--ui-field-fg`. With none of these set, nothing changes.
  __Migration:__ if you set `--ui-surface` alone, set `--ui-ink` (or `--ui-on-surface`) with it, so the text stays
  readable. CSS that only repainted these panels can go.

- `UiBrand`: `logoSize` now sizes the logo in every state, not only a wordmark or the busy ring; an `img` or
  `<picture>` in the `logo` slot fills that square and keeps its ratio. The tagline wraps when there is no room.
  __Migration:__ if you passed `logo-size` and relied on the idle logo staying 2rem, drop the prop. CSS that only
  sized the logo or set `picture { display: contents }` can go.

### Fixed

- `UiAppShell`: the menu rail is a named `region` landmark, not a `group`, so its brand and foot are no longer outside
  every landmark (axe `region`). __Migration:__ a test or CSS that found it by `role="group"` uses `role="region"`.
- `<ui-about>` (static): a click in the dialog's own padding no longer closes it; only the backdrop does.
- `UiComboboxField`: leaving the emptied field shows the rule's message also with `validate-on="blur"`; a choice that
  was cleared is no longer brought back by typing its title when the search stops offering it; a form reset drops the
  typed text and closes the list also when nothing was chosen.
- `UiCollapsible`: wide content (a table) no longer stretches the section and the page; it scrolls in its own box.
- `UiListView` on a phone, map or calendar tab: when the rows go away (no results, empty, error) the list pane and
  its message are shown.
- `UiAppShell`: turning `bare` with the drawer open no longer leaves the page inert. Escape on a hover-opened hidden
  menu leaves the focus where it was.
- Saved views: after a refused versioned write, the writes queued behind it are dropped instead of overwriting the
  store. Deleting the active view also drops it from the share link.
- Lists: `x` selects nothing on a list without selection; changing the searched field clears the selection.
  If your own UI reads `selectedIds` of such a list, set `selectable: true` on its definition.
- `UiChart`: a time axis with `min` past the data keeps its ticks, a cancelled drag does not zoom, and zoom and pan
  keep the same point focused.
- `UiSecurityPanel`: the recovery card no longer says "You have no recovery codes yet" while
  `recovery-codes-left` is above zero.
- A chart whose fixed `y.min` or `y.max` lies beyond all the data draws a scale instead of `NaN` ticks.
- Lists: a descending default sort can be toggled to ascending; a new search scope goes back to page 1; saved views
  no longer write `group=none` over a default group, and keep the layout the URL shows; Reset is not offered for a
  difference a view cannot hold; a failed save keeps its error when a later default write succeeds.
- `UiListView` draws the `actions` slot without `rowActions`, and a card no longer repeats its first column.
- `UiListToolbar` offers only the filters that apply to the layout; `UiFiltersPanel` keeps a reversed half of a
  custom date range until the other half fits.
- Export: excluded rows on a list that cannot page are no longer reported as over the limit; the progress does not
  count excluded rows; a job dropped from the recent jobs is no longer polled.
- `UiAppShell`: `userPlacement="menu"` leaves the user block in the bar on a tablet; a pending hover widening is
  dropped with the page change. `UiNavFooter` lets Escape through while its chooser is closed. `UiUserMenu` draws no
  empty preferences section.
- `UiFileInput` names the file count limit for a folder too. `UiTextField`: a null or empty `maxlength` is no limit,
  a null or empty `placeholder` does not float the label.
- Charts: a time axis shorter than an hour has ticks; zooming out wider than the data shows the whole range; the
  arrow keys leave a series that is zoomed out of view. `UiZoomBox`: double click zooms with `min` of 2 or more.
- Theme: dropping an unreadable background also rechecks the custom text and accent colours; a stopped storage
  watcher paints nothing.
- Problem report: lowercase `basic` credentials are redacted; the cut never splits a surrogate pair.
- `ariaKeyshortcuts` keeps a `+` key, and `brandKit` reads Windows paths.
- Usage guide: reading `build.json` takes `useUpdateCheck({ current, fetchBuild })`, not `fetchVersion`.

## [0.85.2] - 2026-12-31

### Changed

- A large chart redraws faster: text with nothing to escape is no longer rewritten.

### Fixed

- `DialogTitle`: the full-screen button's tooltip sets `aria-label` on its content (`content-props`) rather than the
  overlay wrapper, fixing an `aria-prohibited-attr` accessibility error on Vuetify 4.4.2.
- `UiNewPasswordField`: `required` now reaches the repeat password field too, giving both inputs the native
  `required` attribute and the "(required)" mark beside both labels.

## [0.85.1] - 2026-12-29

### Fixed

- A focused Vuetify field shows one focus frame: `focus.css` and `base.css` no longer ring its inner input, also
  against an app's plain `:focus-visible` rule. An outlined field thickens its border, the other variants get the ring
  round their box.

## [0.85.0] - 2026-12-29

### Added

- `UiNav` draws icons itself: an `icon` of the definition that is an SVG path (as `@mdi/js` exports them) shows in the
  menu and in the icon rail with no slot filled; the `icon` and `group-icon` slots still replace it. A group's optional
  `color` (`NAV_COLORS`, `NavColor`; light and dark) tints the icons of the group and its entries, never the text.

### Changed

- In development `UiNav` warns about menu entries without an icon path when neither the `icon` nor the `link` slot is
  filled. __Migration__: give each entry an `icon`, or keep drawing your own in the slot.

- A busy `UiActionButton` is never `disabled` now, also without the focus or when `disabled` is set too. It keeps the
  focus, is `aria-busy` and `aria-disabled`, ignores presses and is no longer faded. The Save button of `UiPageForm`
  too. __Migration__: a test or style that looks for `disabled` on a busy button looks for `aria-busy`.
- Fields with `rules`: tabbing through a field that nobody changed shows no error, also with `validate-on="blur"`; a
  change, `validate()` or a submit does. __Migration__: a test that only focuses and leaves an empty field types and
  clears it first, or submits; an app that wants the old way calls the field's `validate()` on `focusout`.
- A field with `required` shows "(required)" beside its label (shell text `fieldRequired`, `""` shows none). It is drawn
  by CSS, so the label's text and accessible name are unchanged. __Migration__: add `required` to fields that only a rule
  makes required, drop an asterisk of your own from the label, and add `fieldRequired` to a complete `ShellText` of your
  own (and `selectMissing` and `fileUploaded`, new in 0.84.0).

### Fixed

- `UiActionButton`: the focus returns to the button after its work only when it was lost. A press elsewhere while the
  button is busy means the user has moved on, so the focus stays away; the page does not scroll back.

- Primary buttons, the confirm answer of `UiNativeConfirmDialog` and the "next page" link: under the pointer the fill
  moves away from its text, so the contrast grows with any primary. It used to move toward the text: 3.7:1 in the light
  theme. `--ui-primary-hover` sets the hover fill of the buttons and the link yourself.
- `UiActionButton` and `UiIconButton`: a screen reader hears that the work runs ("Save: Working…").
- `UiPageForm`: a submit with natively `required` fields shows every field's own message and focuses the first wrong
  one; the browser's bubble used to stop it at one field.

## [0.84.0] - 2026-12-28

### Added

- `@evocaslab/ui/report`: an entry without Vuetify or vue-router for a read-only report page (About panel, data
  table, summary chips, stale notice, theme switch and `useTheme`).
- `UiSummaryChips` takes `v-model:selected` for several active filters at once.
- `UiStaleTabNotice` takes `:refreshable="false"` for a page that a reload cannot bring up to date.
- `emptyText` on `UiPageList`, `UiListView` and `UiListState`: the empty state says the page's own sentence and keeps
  its layout and its add button, so an app no longer replaces the whole `empty` slot to change the words.
- `queryStatus(pending, failed, empty)` in `@evocaslab/ui/pages`: the status of a page that loads by one query.
- `UiTextRow`: a row of text with its buttons; the buttons move under the text on a narrow screen or with a long
  translation instead of squeezing it.
- `UiShownOnceLink`: a link or code the server gives only once (an invitation, a password reset) as a read-only field
  that selects itself, a copy button and a note; a refused clipboard is said next to the button.
- `walkPages` (`@evocaslab/ui/testing/page-walk`): opens an app's pages in a Playwright test in every width, theme,
  language and amount of rows and names what looks wrong: weak contrast, sideways scroll, cut text or controls, a scroll
  bar inside a scrolling page, content under a bar, texts on each other, small touch targets, jumps while loading and
  keyboard focus that does not show (`docs/usage.md`, "Walk every page").
- `@evocaslab/ui/lint`: ESLint rules for an app's own `.vue` and `.css` files (colours, spacing, corners, columns that
  cannot shrink, phone width, faint text, focus ring, app-wide styles, own buttons, `autofocus`), with repairs where one
  answer is right. Old findings are counted and may only go down (`docs/look-lint.md`).
- `UiSelectField`: a value that no option has shows as "No longer available" (prop `missingLabel`, text `selectMissing`)
  instead of a blank field; the value stays, and a `required` field still asks for another choice.
- `UiQuantityField`: a screen reader hears which field − and + belong to ("Increase Flour (g)"); `aria-label` is unchanged.
- `UiIconButton`: `busy` shows a spinner and ignores presses; the button keeps its name and the focus.

### Changed

- `UiActionButton` and the "Choose files" button of `UiFileInput`: a button that has the focus when its work starts stays
  focused. It is `aria-disabled` and ignores presses, and is no longer `disabled`; without the focus it is `disabled` as
  before. A test that focuses the button first (`userEvent.click` does) now checks `aria-busy` or `aria-disabled`.
- Filled fields: a label too long for its box wraps and the box grows; it used to be cut with an ellipsis, so at 200 %
  text on a phone its words were lost. Filled `UiMultiSelectField`: the chips sit below the small label, not against it.
- `UiFileInput` and `formatBytes`: sizes follow the page's language (`<html lang>`): "1,5 кБ" in Ukrainian. English is
  unchanged.

### Fixed

- `UiListState` and an info or success `UiBanner` added with its text: a screen reader hears them. The text goes through
  one live region that is in the page first; many readers skip a region that arrives already filled.
- Field errors from the app (`error`, `errors`) that arrive while the user is still in the field are said after a short
  pause; they used to be silent until the field was left and entered again.
- `.ui-field-row`: the button beside a field grows with large text, as the field does.
- `UiFileInput`: a screen reader hears when an upload is done (text `fileUploaded`).
- `UiSelectField` with `readonly`: Escape and shortcuts work again; only the keys that open or change the list are blocked.

## [0.83.1] - 2026-12-27

### Fixed

- Static layer: `static/manifest.json` now lists `theme-init.js`, so a consumer that vendors the first-paint script can
  check its copy like the other static files.

## [0.83.0] - 2026-12-27

### Added

- `UiAboutDialog` passes a `logo` slot on to its panel, so an app can show an inline, animated mark without placing
  `UiAboutPanel` in its own dialog. Without the slot the `logoSrc` image shows as before.
- `UiTextField`: `variant="filled"` now animates its floating label smoothly (`--ui-motion-quick`, disabled under
  `prefers-reduced-motion: reduce`); new `checked`, `checkRules` (opt-in, default `false`), and `checkedText` props
  show a check mark (with screen-reader text) only for an explicit server answer or an opted-in `rules` validator that
  ran and passed on a non-empty value, never for non-empty text, and clear when the value changes.
- Static layer: colour presets for `<ui-appearance>`. The opt-in `static/appearance-presets.js` adds a `ui-preset`
  control; the choice is the same one `UiThemePanel` reads and `theme-init.js` paints before the first paint. With the
  control present, Reset forgets the presets too. Pages that do not load the file are unchanged.

### Fixed

- `UiAppShell`: the signed-out frame (`bare`) no longer keeps the 68 px icon column on a tablet-wide window (600 to
  1023 px, also a phone's "Desktop site"), or on a desktop where the menu was left compact. The page, such as a
  sign-in form, was squeezed into that column and could not be seen.

## [0.82.0] - 2026-12-27

### Added

- Static layer (no framework): `static/prefs.js` and `static/prefs.css`, display preferences for generated pages that
  work from a file: clock (24 h by default), density and motion stored under `ui.display.v1`, `<time datetime>` shown
  day-month-year in Europe/Kyiv (`data-time-zone` on `<html>` changes it), and a `<ui-display>` popover that also holds
  the theme switch and the language picker.
- `reloadOnStaleRoute(router)` and `isStaleChunkError`: a tab left open across a deploy loads the asked page from the
  server when its lazy files are gone, once per page and not while offline (`docs/stale-page.md`).
- `UiUpdatePrompt`: optional `dismissible` prop shows a "Later" button (`laterLabel` prop or shell text `updateLater`)
  that emits `dismiss`; off by default, so existing behaviour is unchanged.

### Fixed

- `UiAuthCard` (sign-in, invitation, reset): on a phone the main button is as wide as the fields and 44 px high, without
  the keyboard hint; it used to drop under the hint and stick out to the left. On a wide screen it ends with the fields.
- `UiActionButton`: keyboard focus is on the button again when its work ends; it used to fall to the top of the page. A
  long label wraps inside the button instead of running past a narrow screen (`static/site.css` too).
- `UiSelectField`: with an `id` of the app's own, the field had no label (a press on the label did nothing and a screen
  reader read no name) and a form could not focus it on an error.
- `UiNativeConfirmDialog`: a busy dialog shows a spinner on its confirm button, and after a failed try the focus is on
  that button again, so Enter tries once more. A slot field with `autofocus` or `data-autofocus` has the focus when the
  dialog opens, as in `UiConfirmDialog`; the answer button used to take it.
- `UiQuantityField`: a screen reader hears the new value after a press on − or +; the press used to be silent.
- Error and warning colours in an app without `tokens.css` or `vuetify.css`: on a dark page, field errors, banners, list
  notices and danger buttons use a light red or amber. The dark red they fell back to was about 2.6:1.
- `UiSelectionBar`: after Clear, "Select all matching" or a bulk action by keyboard the focus moves to the checkbox,
  instead of falling to the top of the page.
- `UiUserMenu`: a dialog opened from the menu (shortcuts, About, a report, a link without `href`) returns the focus to the
  account button when it closes; it was lost with the closed menu.
- `UiTabs`: with a selected id that no tab has (an old link, a tab that is gone), the keyboard can still enter the tab list.
- `UiFileInput`: after Remove, Cancel, Retry or Dismiss by keyboard the focus moves to the button of the next row, or to
  "Choose files" when none is left, instead of falling to the top of the page.
- `UiListState` (and `UiListView`): after "Try again" or "Clear all" by keyboard the focus moves to the skeleton and then
  to the rows, instead of falling to the top of the page.
- `UiLoadSection`: after "Try again" by keyboard the focus follows to the placeholder and then to the content, instead
  of falling to the top of the page.
- `UiListPager`: keyboard focus stays in the pager when Next reaches the last page (or Previous the first) and when the
  pager is `disabled` while rows load; it used to fall to the top of the page.
- `UiFormDialog`: a new `error` is scrolled into view; under a long form, or on a phone, it could appear out of sight.

## [0.81.0] - 2026-12-26

### Added

- `UiThemePanel` and `UiAppearancePanel`: `compact`, a short form for a settings dialog or a side panel. Mode and
  contrast stay open; the light theme, the dark theme, their custom colours and the preview are closed sections that
  name the current choice, the scheme in use first. "Reset to brand default" stands at the end, and only while something
  differs from the default.
- `UiThemePanel` and `UiAppearancePanel`: `collapsible`, the whole panel as one closed row that names the mode and the
  preset in use ("System, Brand dark"). It stays open or closed as it was left in the tab. `changed` keeps Reset in view
  for choices an app keeps beside the panel.

- `UiCollapsibleGroup`: sections as one list, with one frame and a line between the rows; any number may stay open.

### Changed

- `UiCollapsible`: the row reads as something to press. The arrow stands in a small round ground, an open row stays tinted,
  hover and press are stronger, and an open `plain` section has a line down the start of its body, which moves the body in
  by 0.75rem. `UiNav` keeps its look.
- `UiAccordion` shows its sections as one list, like `UiCollapsibleGroup`.
- `UiThemePanel` sits on its container's ground and takes its text colour; it no longer paints `--ui-panel-bg`. Set
  `--ui-theme-panel-bg` to give it a ground of its own.
- `UiCollapsible`: the trigger's corners follow `--ui-chip-radius` up to `--ui-control-radius`, never a pill.

### Fixed

- `UiCollapsible`: the arrow stood below the middle of its row.
- `UiCollapsible`: with a pill-shaped chip radius the header row was a pill whose text and chevron met its round ends.
- `UiCollapsible`: an open section no longer cuts the sides off the focus ring of a control as wide as itself.
- `UiTooltip`: a bubble that would run past the side of the window opens towards the other side, so the page no longer
  scrolls sideways.
- Fields show one focus ring, on the box, also where the page has an `input:focus-visible` rule of its own; a focused
  button at the end of a field rings alone. The ring follows `--focus-ring` and `--focus-offset` like every other
  control's (`--ui-field-focus` still colours the border, and the ring where `--focus-ring` is not set).

## [0.80.1] - 2026-12-26

### Fixed

- `UiAppShell`: the menu's mode picker is no longer painted under the page where it is wider than the icon rail, and on
  a short window it scrolls instead of leaving the top.
- `UiChart`: with no rows it shows "No data to show." instead of an empty plot and an empty data table.
- `useDiagramZoom`: after a drag that ended without a click, the next click is no longer lost.
- Shortcuts: a symbol binding that names `shift` (`mod+shift+.`) no longer runs without Shift. Write a symbol that
  needs Shift as the character itself (`?`).
- `createBackendCall`: a response body that fails to arrive is a `BackendError`, not a raw `TypeError`.
- `parseTime`: `10m`, `9:30m` and `12.` are no longer read as times.
- Saved views: a changed second sort level is reported as "sort", not "filters".
- `UiCollapsible`: a click on a button in a section that is still opening is no longer lost.
- `UiRowActions`: a tooltip that does not contain the button's label no longer replaces it as the accessible name; it
  is the hover text and description.
- `usePins`: after a failed first read, `toggle` returns false and writes nothing, so the stored pins are not replaced.
- List export: ticked rows on a list that cannot page no longer start a server job for every match; the dialog reports
  a failed export instead.
- `UiCommandPalette`: Enter and the arrow keys follow the order on screen when Recent or groups reorder the commands.
- `useAuditLog`: no older page is asked for with the old cursor while a new query loads, and a dropped older page no
  longer blocks the next one.
- Saved views: applying one restores its "Search in" field.
- Charts: a blank cell is no value (not zero); bars on a number or time x axis stand at their values, inside the plot.
- `exportPanelValue`: `variables` holds both the light and the dark colours whatever the chosen mode.
- `UiDateTimeField`: clearing the value from outside also clears the two parts.
- `fromMilli`: a value between -1 and 0 keeps its minus sign.
- `usePins`: a `toggle` after a failed first read reads the pins again; once a read succeeds, pinning works.
- Charts: panning a zoomed bar chart at its edge no longer widens the range.
- Saved views: a changed "Search in" field counts as away from the default, so "Reset to default" is offered.
- List export: when a retry cannot succeed the dialog offers only Close.
- `UiAuditLog`: "Load older entries" is marked busy and disabled while the list loads again (`reloading` in
  `useAuditLog`).
- Ports of the chart renderer: blank cells and the bar positions on number and time axes changed; check the port
  against `src/chart/fixtures/`, the new `time-bars` one included.

## [0.80.0] - 2026-12-25

### Changed

- `plainElementProblems`: a second `h1` outside a dialog is named (`many-headings`), and a subtitle away from the
  first heading no longer counts as its description.

### Fixed

- Page header and templates: a language switch in a reactive `uiPageConfigKey` config now reaches mounted pages.

## [0.79.0] - 2026-12-25

### Added

- `@evocaslab/ui/pages`: `UiPageHeader`, `UiPageBlock`, `UiPageReading`, `UiPageDashboard` and `UiPageDetail` for an
  app without Vuetify or vue-router, which the main entry needs.

### Fixed

- `plainElementProblems`: an unrelated paragraph elsewhere in the `header` no longer counts as the page's description;
  it must stand beside or right after the main heading.

## [0.78.0] - 2026-12-25

### Added

- `plainElementProblems` (`@evocaslab/ui/testing/plain-elements`): a report for an app's Playwright test that names
  browser-default controls, a page without a main heading or description, two main actions, and dialogs, tables, menus
  and the like that the kit did not draw.

- Page templates that look ready: `UiPageReading` (a lesson or guide: text at a readable measure, contents list, previous
  and next) and `UiPageBlock` (a titled card with rows or facts); `hero` and the `highlight` slot make
  `UiPageDashboard` a home page. Copyable examples for home, list, detail, form and reading.
- `UiPageHeader` and every page template: `action`, the page's one main action (a button that emits `action`, or a link
  with `to`), and the `meta` slot under the subtitle. An empty page shows the action in its empty state.
- `static/pages.css` and `static/site.css`: the home and reading pages as plain HTML and CSS, without Vue or script
  (docs/static-layer.md).
- Icons `forward` and `empty`; `PageText` has `previous` and `next`.
- `brandPlugin` of `@evocaslab/ui/vite`: `import brand from "virtual:ui-brand"; app.use(brand)` gives an app its
  Brandforge kit's colours, fonts and logo at once. Types: `@evocaslab/ui/vite/client`.
- `useList` / `UiListPaging`: cursor paging without `total` via optional `ListSource.total` and `hasMore` (always
  "Load more" mode, `rowsShownNoTotal` text in `ListText`, `LIST_TEXT_UK` and `LIST_TEXT_RU`). Without `total`, export
  needs `exportAdapter`.
- `ListDefinition.searchKey`: custom URL query key for search (default `"q"`).
- `UiListToolbar` and `UiPageList`: `searchSubmit` prop for Enter/button search submit instead of debounced typing.
- `UiPageList`: `compact` prop (forwarded to `UiListToolbar`), `#before-toolbar` and `#after-list` (in every state)
  slots, and per-column `#cell-<key>` slots forwarded to `UiListView`.
- `ListColumn.labelText`: reactive label getter evaluated on render and export so column labels update on a language
  switch.
- Page templates (`PageStatus`, `UiPageList`, `UiPageDetail`, `UiPageForm`, `UiPageDashboard`): `"forbidden"` status
  with `#forbidden` slot and `forbidden` / `forbiddenBody` in `PageText` and `PAGE_TEXT_UK`.
- `UiPageForm`: `savingLabel`, `novalidate` and `formLabel` props, and Ctrl+Enter / Cmd+Enter submit from any field.
- `UiUserMenu`: `groups` prop (`UserMenuGroup`, `UserMenuLink`) renders divided link/action groups inside the disclosure
  panel (empty groups are skipped).
- `UiCommandPalette`: optional `kind` label per `Command` result row and async `provider(query, signal)` prop with
  automatic cancellation of stale requests (`CommandProvider`).

### Changed

- Page templates: larger title, a muted subtitle, states with an icon and a primary retry, a loading placeholder in the
  shape of the page, and a quiet one-row toolbar for `UiPageList` with `compact`.
  __Migration__: a form page is now at most 48rem wide with 1rem between fields; set `--ui-page-form-width: none` for the
  old width. An app that fills all of `PageText` itself adds `previous` and `next`. For an app's own CSS or tests: the
  retry button of a failed page is `.ui-action` (was `.ui-list__btn`); the subtitle sits inside `.ui-page__heading`
  beside the actions (was under the title bar); the gap between the parts of `.ui-page` is 1.5rem (was 1rem;
  `--ui-page-gap: 1rem` brings it back); `.ui-card` of `static/parts.css` takes its border from `--ui-card-border` when
  that is set.
- `UiListView`: the buttons in a card stand 0.5rem apart from the text and from each other.

### Fixed

- `UiListView`: the `cards` layout (including phone cards) now renders `#cell-<key>` and `#cell` slots instead of
  always showing plain text.
- `UiPageForm`: sticky action bar uses `--ui-page-actionbar-bg` / `--ui-surface` and `--ui-page-actionbar-color` /
  `--ui-ink` before falling back to `Canvas` / `CanvasText`.
- `useList` no longer reads `source.total` or `source.loading` synchronously during setup when clamping the page; a
  consumer whose `total` is derived from `list.query` no longer throws `ReferenceError` on initialization, and the page
  is still clamped once the total is known.

## [0.77.0] - 2026-12-24

### Added

- `UiCommandPalette` takes asynchronous results: it emits `query`, shows the app's `results` after its own matches
  without filtering them again, and says it is busy while `searching`.
- Brandforge kits from the box: import the kit's `tokens.css`, then `@evocaslab/ui/brand.css`, for its colours and
  fonts in light and dark. It needs the roles paper, ink and primary. `UiBrand` draws the kit's mark once the app
  provides `uiBrandKitKey` (`brandKit`). `brandContrastProblems` (`@evocaslab/ui/testing`) names every pair of a kit
  that fails WCAG AA.
- `brandVuetifyThemes(tokens)`: the Vuetify light and dark theme colours of a kit, for the parts Vuetify draws.
- `@evocaslab/ui/vuetify.css`: an opt-in bridge from the Vuetify theme to the `--ui-*` variables, so an app drops its own
  mapping.
- Icons by meaning: `UI_ICONS`, `uiIconsKey` (override single icons app-wide, `""` hides one where the control keeps
  words) and `useUiIcons`. `icon` props of buttons and dialogs take a meaning such as `"save"`. `DialogIcons` has
  `edit`, `confirm`, `info`, `upload`, `shieldKey` and `bookmarks`, so `uiDialogConfigKey` re-icons every dialog.
- `UiBanner`: the `success` tone, an icon per tone (`icon` prop, `icon="none"` or the `icon` slot replace or drop it) and
  an optional `retry` button (`retry` event).
- Docs site: a home page with ready blocks and pages listed by group, and a "Use your brand" page (`#/brand-kits`) with
  a live switch between two kits and the customizing steps.
- `UiFiltersPanel`: the `after-button` slot, for controls right after the Filters button and before the chips.
- `UiPageList`: give it the `list` of `useList` and it renders the whole list page (toolbar, refresh, rows, paging and
  every state), each part replaceable by a slot (`noToolbar`, `noPaging` drop the default); `status` is now optional. All page templates: a `header` slot is new on
  `UiPageList`.
- `UiPageForm`: Save and Cancel by default (`cancel` event, `noCancel`, `saveLabel`, `cancelLabel`, slots `save`, `cancel`), `saveError` shown as
  an alert, an unsaved-changes guard with `model`, and the fields' `rules` run on submit with focus on the first invalid
  one. `PageText` has a new `cancel`. __Migration__: the action bar now always shows; a form with its own buttons in
  the default slot moves them to `actions-bar`. A failed rule inside the form now holds back `submit`; a field's server
  `error` does not.
- `UiCheckboxField`: a native checkbox or, with `variant="switch"`, a switch, with label, hint, errors and `rules` like
  the text fields, a boolean or list `v-model`, `indeterminate` and a 44 px target. Look: `--ui-check-color`.

### Fixed

- A danger `UiActionButton` or `UiIconButton` without `--ui-danger` is readable in the dark theme.
- Docs site: it wears the library's own brand kit, card borders are quiet in the dark theme, and the copy button no
  longer covers code.
- `UiDateTimeField` in split mode passes `readonly` to both the date and the time input; an explicit `readonly`
  left them editable.
- The installed package carries `docs/usage.md` and `docs/entry-points.md`, which the README links to.

### Changed

- The kit's dialogs, buttons, `UiPageHelp`, `UiAuthCard` and `UiProblemReport` draw their own icons as inline SVG, so no
  icon font or Vuetify icon mapping is needed. An app that mapped the old `mdi-...` defaults to another icon set now
  overrides them with `uiIconsKey`. Names an app passes in `icon` props or `uiDialogConfigKey` still work.
  __Migration__: none needed for apps using the Material Design Icons font.
- `UiRefreshButton` shows a refresh icon before its label, and only the icon when `compact` (no `icon` slot needed).
- `UiBanner` shows the icon of its tone.
- `UiListToolbar` groups its controls in two levels: Find and Views are tinted, and Order, Layout and Layout options
  share one card with captions instead of three boxes. "Shown filters" sits beside "Filters", before the filter chips.
  The "view changed", dropped filters and refresh messages are one strip with their buttons apart. On a phone the folded
  toolbar drops the Find box and caption. No API, saved view or text changes.

## [0.76.0] - 2026-12-24

### Added

- `UiAppShell` and `UiNavFooter`: `sides` lets a user choose the menu side in the foot's mode chooser; the choice is kept
  with the menu mode in `ShellPrefsStore`. Without `sides` nothing changes. New texts `navSideGroup`, `navSideLeft`,
  `navSideRight`; `useShellPrefs` takes optional `defaults`. A side stored before this release is `start`, so an app
  with `side="end"` that now gives both `sides` shows `start` to users who had changed the menu mode.

## [0.75.0] - 2026-12-24

### Added

- Motion tokens (`motion.css`, also in `static/tokens.css`): every duration of the kit is a `--ui-motion-*` variable an
  app can change on `:root`. The kit's stylesheets import it themselves. A framework-free page that vendors
  `parts.css` or `diagram.css` needs `static/tokens.css` for the fades; without it they happen at once.
- `UiDiagram` and the framework-free `<ui-diagram>` (`static/diagram.js`, `static/diagram.css`): make an Atlas drawing
  interactive, with hover and pin lighting the path, arrow keys, step-through, zoom, pan and fit, and box tooltips
  ([docs/diagram.md](docs/diagram.md)).
- `UiComboboxField`: one choice from a long list, found by typing (the ARIA combobox pattern), with the label, hint,
  errors and rules of `UiSelectField`. A `required` one stops the form while empty, and `name` posts only a value
  that is in `options`.
- `UiTextField`: `counter` (characters, out of `maxlength`), `clearable` (a Clear button) and `autoGrow` with `maxRows`
  for `multiline`. The class `ui-reserve-errors` on a form or a field keeps a line free for the error message, so a
  message that appears on blur does not move the control below.
- `UiSecurityPanel`: `addPasskey` (the name field and button, event `enrolPasskey`; `rpId`, `passkeyStatus`),
  `canGenerateCodes` (`false` disables "Generate new codes" and says why) and `sessionsError` (an alert with "Try again",
  event `retrySessions`).
- `UiListView` emits `rowClick` for a click on a row outside its controls, and for Enter on the focused row.
- Texts `credMethodIsSetUp` (the state of a method with no date; an app that set only `credMethodSetUp` keeps its
  wording), `secRecoveryNeedsFactor`, `fieldClear`, `fieldCount`, `fieldCountOf`, `comboboxEmpty`, `comboboxResults`
  and `comboboxResultsOne`.

### Changed

- The command palette and the nav footer chooser open at once; the toast enters in 0.12 s (was 0.15 s).

### Fixed

- A list whose page is past the last one (rows were removed, or an old link) goes to the last page.
- The theme's `.js` modules import each other with file extensions, so plain Node can load them (a consumer no longer
  needs `server.deps.inline` for `@evocaslab/ui` because of this).
- `UiConfirmDialog`: a field with `autofocus` in the body keeps the focus on open (it moved to an answer button), and a
  new `error` is scrolled into view. New `unsaved` prop: the "Unsaved changes" badge on the title.
- `UiUpdatePrompt`: the space between the sentence and the version is no longer lost.
- `UiRelativeTime`: the short date is written in `timeZone`; a tap inside a link no longer follows the link; the bubble
  sits in the top layer and flips, so it is no longer clipped. New `uiRelativeTimeDefaultsKey` sets the defaults for an
  app once; `shortDate` also takes `{ now, timeZone }` as its third argument.
- `UiColumnsMenu`: the panel floats over the page instead of pushing the content down.
- `UiListState`: a default slot for the ready content and `reloading`, which covers it while the list is fetched again.
- `UiVersionInfo` takes `extra` rows, `UiStepUpDialog` takes `title`, `intro` and a slot, `UiBrand` takes `logoLabel`
  and `stacked`, `UiCommandPalette` has a `footer` slot.

## [0.74.0] - 2026-12-23

### Added

- `UiAppearancePanel`: theme, contrast, font and font size, plus collapsed Advanced settings (reduce motion, the app's
  right-click menus, a screen reader hint, an `advanced` slot); `watchStoredAppearance` and `appearanceInitScript` paint
  the choice. With the app's menus off, `useContextActions` / `UiContextActions` leave the browser's menu alone.
  `UiThemePanel` has a `basics` slot. `theme-init.js` paints the new fields too, and `<ui-appearance>` Reset clears them.
- `UiUserMenu` `showSignOut` (default `true`; `false` leaves Sign out out, for an app without a session) and `showName`
  (the name next to the avatar in the bar, cut with an ellipsis). `UiNav` entries take `description`: the link's tooltip
  (in the icon rail "Label: description") and its accessible description. `UiAppShell` `menuBadge` (a count or `true` for a
  dot) and `menuBadgeLabel` mark the phone menu button for waiting counts, announced in the button's name.
- `UiToastHistory`: an `icon` prop shows the button as a bell without text (same accessible name), and below 600 px the
  popover spans the screen instead of running off it.
- Static layer: `<ui-appearance>` (opt-in `static/appearance.js` and `appearance.css`) with mode, contrast, font size,
  reduced motion and reset. Mode and contrast are one choice with `useTheme` and `UiThemePanel`; `theme-init.js` paints
  all of them first. A panel value that holds only `mode` or `contrast` keeps the brand schemes, and the paint cache now
  holds both schemes whatever the mode.
- `@evocaslab/ui/vite`: `buildInfo` can take the version from the last `vX.Y.Z` tag (`versionFromTags`, shown as
  `0.1.2+170` with commits since) or from an environment variable (`envVersion`, for builds without git).

### Fixed

- `UiListView`: a long list with rows of uneven height no longer freezes the page while scrolling (the row-height
  estimate could flip between two values without end).
- `focusFirstError` (so `UiFormDialog` and `UiAuthCard`) focuses a failing Vuetify field that has a `name`; before, a
  submit with errors left the focus where it was.
- The phone drawers of `UiAppShell` and `UiNavDrawer` take the focus again when opened from the keyboard: the panel is
  visible at once on the way in (only closing animates its visibility), so the first entry can be focused.
- Static language picker: a stored choice no longer changes `<html lang>` and `dir` on a page of a multi-page site,
  where the choices are links to other pages.
- `UiStepUpDialog` with several methods: the focus starts in the password or code field, not on the method choice.
- `UiProblemReport`: Escape no longer closes the dialog while the report is being sent.
- `UiListToolbar` / `useRovingGroups`: the Filters button and the rest of the find group are reachable by keyboard. A
  text field or select keeps its arrows, so it is now a Tab stop of its own, beside the group's stop for the other
  controls (the sort "Add sort level" select too).
- `useModalStack`: a hand-made modal with `aria-modal="true"` is no longer made `inert` while a modal is open.

### Changed

- `UiRefreshButton`: the "Updated …" text is a `<time datetime>` element whose `title` gives the full date and time.
- `UiVersionInfo`, `UiAboutPanel` and `UiAboutDialog`: a `date` that is an ISO date-time now shows as local time
  with the zone name and its age (the copied diagnostics carry the zone too); new `timeZone` prop. Other text is
  shown as before.
- Buttons inside a list card and the settings card save button take the concentric corner radius; the list card takes
  `--ui-card-radius`. __Migration__: the save button no longer reads `--ui-button-radius`.
- Colour tokens have two layers: 11-step OKLCH scales (`--ui-neutral-*`, `--ui-brand-*`, `--ui-red-*`, 50 to 950) and the
  semantic names as aliases of a step. The visible colours of the semantic names are the same (focus and light
  `on-primary` move by at most one 8-bit unit); `tokens.json` adds a `scale` group.
  __Migration__: script that reads a colour token with `getComputedStyle` now gets an `oklch()` value, not hex; take the
  hex from `tokens.json`.
- New token `--ui-danger`: errors, error borders and error banners read it, so in the dark theme they turn light red
  (the old `#b3261e` failed WCAG AA there). An app's own `--ui-danger` still wins.
- `ThemePanelValue` is now `v2`: `{ mode, contrast, light, dark }`, where each scheme holds `preset`, `background`,
  `foreground` and `accent`. The default storage key is `ui.theme-panel.v2`; a stored `v1` choice is read and migrated.
  __Migration__: code that reads or builds the value uses the scheme blocks (`value.dark.accent`, not `value.accent`);
  an app that passes its own `storageName` keeps it (old values under it are migrated), and one that hard-codes
  `ui.theme-panel.v1` drops that argument.

### Fixed

- Spacing and alignment faults found on the demo pages: the date and time parts of `UiDateTimeField` no longer touch;
  segmented choices without icons (`UiLanguageSwitch`) keep their text on a narrow screen instead of going blank;
  Layout and Layout options are two toolbar groups with a gap on a wide screen, and `UiViewMenu` used outside a list
  toolbar keeps its gaps; an extra link on `UiErrorPage` sits on the buttons' centre line; "Got it" in `UiWhatsNew`
  has space above it; the version flag no longer breaks across two lines. In the demo, the plain-button style no
  longer reaches any button with a `ui-` class.
- `UiBusyOverlay`: the label has a solid backing, so it stays readable over a line of content on a short region.
- `UiAuditLog`: a time stays on one line on a phone instead of breaking one word per line.

### Added

- Nested radii (B-261201-ui-nested-radius-tokens, slice 2): tokens `--ui-inner-radius-min`, `--ui-card-padding` and
  `--ui-card-border-width`; the `UiCollapsible` card header and the confirm dialog buttons take the concentric radius
  (the dialog buttons now sit on the 0.25rem floor); `DESIGN.md` names the pattern; the demo shows tight and roomy padding.
- `UiTotpReplaceDialog`: dialog to replace the active authenticator app in one step without removing the old one first
  (`UiFormDialog` + `UiTotpSetup` in `bare` mode); emits `submit` (6 digits) and `cancel` once on Cancel, Esc or
  close, and states that the current authenticator keeps working until confirmed.
- `UiNav` section headers: with several groups the header is a muted, small, uppercase, letter-spaced label with a
  divider and spacing between sections (`--ui-nav-divider` token, `--ui-muted` colour), and a muted chevron that takes
  the full colour on hover. In the rail a thin low-contrast rule separates the sections, and each section keeps its name
  as its `aria-label`.
- Demo page "Lists by task" (`list-pages-index`): the list pages grouped by what a reader wants to do (show rows, filter
  and sort, save a view, export, edit in place), each with a link.
- `UiActionButton` (busy while its promise runs), `UiIconButton` (icon-only row action with a tooltip), `UiDragHandle`
  (a grip that reorders by Up, Down, Home and End) with `useReorder`, `moveItem` and `moveTarget` for pointer drag, and
  the spacing scale `@evocaslab/ui/spacing.css` (`--ui-space-1` to `-8`).
- `UiThemePanel`: `extensionStorage` keeps the choice in a browser extension's storage, `exportable` adds an "Export
  theme" button (`exportPanelValue`, `importPanelValue`); `watchStoredPanelValue` keeps a page on the choice without the
  panel (system scheme and contrast, other windows); `@evocaslab/ui/static/theme-init.js` (also exported as
  `@evocaslab/ui/theme-panel-init.js`) is the first-paint script as a file, usable under a strict content security policy.
- `UiThemePanel`: separate Light and Dark theme sections, a custom foreground, `contrast` (`default` | `strong` |
  `system`; `strong` targets 7:1 text and 4.5:1 boundaries and follows `prefers-contrast: more`), a `preview` slot, and
  `asyncStorage` with `createThemeSyncStore` / `extensionThemeStorage` for a store other than `localStorage`.
- `UiTabs`: the selected tab's underline and icon follow the theme accent (`--ui-primary`).
- `UiTabs`: optional `panels` prop (default `true`; set `false` for a tab-list-only mode with no tabpanels and no
  `aria-controls`), a trailing `#end` slot beside the tab list (outside `role="tablist"`), and optional
  `UiTabItem.title` (tooltip) and `UiTabItem.badgeLabel` (screen-reader text for the badge).

- Charts: a line chart with several series writes each series name at its last point, in the right margin, when the name
  fits and does not overlap another label; otherwise the legend stays the only name. `UiChart` and `<ui-chart>` draw the
  same labels (`renderChart`, `ui-chart-labels` group in the SVG).

- `@evocaslab/ui/tokens.css`, `@evocaslab/ui/tokens.json` and `@evocaslab/ui/base.css` entry points. The tokens are
  generated from one source (`brand/generated/tokens.json` plus a look table; `just release-tokens`, kept current by a
  test): `--ui-*` colour roles light and dark, font stacks, radii, shadows and focus, as CSS and as W3C DTCG JSON.
  `base.css` is the reset, typography, focus ring, forced-colours and print rules, reading only those tokens.
- `UiTooltip` `placement="end"`: the bubble sits beside the trigger, so the tooltip of a focused icon button in a stacked list
  no longer covers the next row's button.
- Chart core `colours: "class"` option (`renderChart(spec, rows, { colours: "class" })`): series colours as
  `ui-chart-fill-N` / `ui-chart-stroke-N` classes (defined in `static/chart.css` and the `UiChart` stylesheet) instead of
  inline `style` attributes, so a page with a chart passes a strict CSP with no `style-src-attr 'unsafe-inline'`.
  `<ui-chart>` redraws in class mode ([docs/static-layer.md](docs/static-layer.md#ui-chart)). The default is unchanged.
- `static/code.css`: the code blocks of documentation sites (surface, language label, Pygments token colours, light and
  dark), used with `ui-copy`; listed in `static/manifest.json` ([docs/static-layer.md](docs/static-layer.md#codecss)).
- `static/layout.css`: the shared layout of documentation sites (large-screen root size, page width, 70ch prose, the
  `.page` / `.toc` grid, scrolling `pre` and `.scroll` boxes); listed in `static/manifest.json`
  ([docs/static-layer.md](docs/static-layer.md#layoutcss)).
- Shared light/dark scrollbar styling (`@evocaslab/ui/scrollbar.css`, also imported by `theme.css` and `appShell.css`)
  with `--ui-scroll-thumb`, `--ui-scroll-thumb-hover` and `--ui-scroll-track` tokens (also in
  `static/tokens.css`), `color-scheme` synced with `data-theme`, `.ui-scroll` / `.ui-scroll--stable` helpers, and
  `overscroll-behavior: contain` (plus `scrollbar-gutter: stable` where appropriate) on inner scroll containers. The
  scrollbar rules are page-wide for an app that imports the theme switch or the app shell.

### Changed

- `UiNavFooter` / `UiAppShell`: the sidebar menu mode switcher now pairs a one-click collapse/expand toggle with a mode
  picker (icons, short descriptions, active highlight, arrow-key navigation, click-outside dismissal, and hiding
  `Hover` on touch-only `(hover: none)` devices), and `UiAppShell` transitions rail width and peek states smoothly
  while cancelling stale hover timers on mode changes.

### Security

- `static/chart.js`: the redrawn chart SVG and the focus overlay are parsed with `DOMParser` and imported as nodes, no
  longer set with `innerHTML` (CodeQL `js/xss-through-dom`).

### Fixed

- `copyText` / `UiCopyButton`: the plain-http textarea fallback now copies from a button inside a modal `<dialog>` (the
  textarea goes into the dialog, since everything outside a modal is inert).
- List bulk-action bar (`UiListToolbar`, rows selected): its buttons are 40 px like the toolbar's controls (were 36 px), and
  the bar takes the toolbar groups' 8 px corners and softer border.
- List toolbar: a selected layout button (`Cards`) and the disabled default-view star of Saved views no longer lose their
  text colour to an app's own `button:disabled` / `button[aria-pressed]` rule (near-black on a dark ground, or an invisible
  star); both keep the page's text colour, a disabled `.ui-list__btn` is dimmed by `--ui-list-disabled-opacity` (default
  0.6) and the current default view's star stays at full strength. A toolbar zone taller than its content (stretched to
  the tallest zone of its row, like Find beside an open Views zone) keeps its label and controls at the top instead of
  spreading them over the height.
- `UiAboutPanel` showed the page's build and date twice (under the headline version and in the version rows); it now
  shows them once, in the rows.
- The README logo is one PNG with an absolute URL, so package registry pages can show it (no animation or dark variant).
- `createBackendCall`, `parseTime` and `parseChangelog` no longer slow down on very long runs of slashes or spaces (CodeQL ReDoS alerts).
- `UiTabs`: below 560 px the tab list stays on one horizontally scrollable row instead of stacking vertically, and
  scrolls the list horizontally to keep the selected tab visible.
- `UiBusyOverlay` and `UiLogoLoader` keep their `role="status"` region in the page and fill it afterwards, so a screen
  reader that skips a region inserted with its text still announces them (the busy cover itself is now `aria-hidden`).
- `UiToastHost`: the pointer leaving a toast no longer resumes its auto-dismiss clock while keyboard focus is still on
  it; an identical push to a paused toast refills its time without starting the clock. Closing or acting on a focused
  toast, `UiBanner` Dismiss, `UiErrorSnack` Close and `UiStaleTabNotice` Dismiss move focus to the next control instead
  of dropping it on the page body (new `keepFocusAfterRemoval` helper, internal).
- `UiReadinessNotice` keeps its `role="status"` region in the page while the list is empty. `UiStaleTabNotice` default
  texts come from the shell texts (new `staleTabMessage`; `refresh` and `bannerDismiss` are reused), props still win.
- `UiRowActions` shows a destructive link action in the danger colour inline (it did so only for buttons and in the
  menu); `UiListView` card actions get the same danger style. `UiErrorPage`: the doc comment now says the `actions`
  slot adds to the buttons (use `actions: []` to replace them).
- `UiUserMenu` no longer sets `aria-haspopup="dialog"` on its button: the panel is a disclosure group, not a dialog.
- `UiStepUpDialog` preselects the first method that can work (never an unsupported passkey) and moves the choice when
  `methods` changes.
- `UiDateTimeField` (split mode, the default) now passes `disabled` and `required` to both inputs; `UiDateTimeField`'s
  "(time)" label and `UiTimeField`'s default invalid text come from new shell texts `dateTimeTimePart` and `timeInvalid`
  (English and Ukrainian), so an app that translates the shell texts gets them translated.

## [0.73.0] - 2026-12-18

### Added

- `SignInField.hint`: an app's own sign-in field can say what to type.

### Fixed

- `UiAuthCard` (and so `UiSignInFlow`): the fields and buttons of the card body have 1rem between them; they were flush.

## [0.72.0] - 2026-12-18

### Added

- `ThemePanelDefaults.brandAccent` (`{ light, dark }`): an app's brand colour for the buttons and links of the `light`
  and `dark` presets, in place of the library's own.

## [0.71.0] - 2026-12-18

### Added

- `UiNativeConfirmDialog`: the confirmation on a native `<dialog>`, for an app without Vuetify, with the focus and Esc
  rules of `UiConfirmDialog`, `busy`, `error`, an `alt` action slot and icon slots.
- `UiAppShell`: on a phone (or the hidden menu), a swipe on the open drawer towards its edge closes it, like Esc and
  the close button, which still work. Swipe on list rows is not added; the row menu already covers touch. Rationale:
  `docs/decisions/0003-touch-gestures.md`.

## [0.70.0] - 2026-12-18

### Added

- `SHELL_TEXT_UK` and `PAGE_TEXT_UK`: opt-in Ukrainian texts for the shell and password components and for the page
  header and save states. The README now says that the auth card and sign-in flow need Vuetify.
- Plain Vue apps can import `UiTabs`, `UiAboutPanel`, `UiLoadSection`, `UiErrorSnack` and their prop types
  from `@evocaslab/ui/activity` without installing Vuetify or vue-router.

## [0.69.3] - 2026-12-17

### Fixed

- `DialogTitle` and `UiConfirmDialog` type-check with vuetify 4.4 in a consumer that uses
  `exactOptionalPropertyTypes`.

## [0.69.2] - 2026-12-17

### Fixed

- `UiAppShell`: the unfocused "Skip to content" and "Skip to menu" links no longer show over the text above a shell
  that does not start at the top of the page (a framed or demo shell).
- `UiSettingsCard` (also in `UiChangePasswordForm`): the Save button of an explicit card is styled as the primary
  button from `--ui-primary` and `--ui-on-primary`, not the browser's grey one.

## [0.69.1] - 2026-12-16

### Fixed

- `static/parts.js`: a `<ui-badge>` or `<ui-chips>` that moves in the page (a sorted list) no longer adds its listeners
  again, so one tap opens the tooltip instead of opening and closing it.
- `static/chart.js`: a chart with one series shows no legend button.

## [0.69.0] - 2026-12-16

### Added

- Static layer (no framework): `static/tokens.css` (brand colour roles as `--ui-*`, light and dark), `static/parts.css`
  and `static/parts.js` with `.ui-card`, `<ui-badge>` (tooltip on hover, focus and tap, Escape closes) and `<ui-chips>`
  (filter chips; the `.ui-chip` class also works alone for a page with its own filter), and the page `demo/static-parts.html` under a strict CSP. `<ui-chart>` gains time-range buttons
  (`data-range`), a visually hidden text table (`data-table="sr"`), tap and Enter to select a point, and a bar click
  that lists its period's items (`data-list`, `ui-chart-select`). The chart SVG still carries inline `style`
  attributes, so a strict CSP needs `style-src-attr 'unsafe-inline'` for charts.
- `UiSlideDeck`: slides one at a time as an accessible carousel (dots, previous and next buttons, arrow, Space, Page,
  Home, End and digit keys, a `toolbar` slot, print layout of one slide per page), driven by the new `useSwipe`
  composable (and its pure `SwipeTracker`): a drag that follows the pointer with resistance at the ends, a far or fast
  flick, a tap in the left or right third, a long press and a sideways wheel; vertical scrolling and reduced motion
  are respected. The content of the slide in view fades up in turn, only on screen and with motion allowed.
- `UiSlideDeck` keys: `[` and `]` emit `group` (-1 or 1), L emits `language`, F toggles full screen, ? opens a help
  list of the keys (props `helpTitle`, `helpRows`, `helpCloseLabel`) and Esc closes it.
- `UiHotkeyHelp`: a panel that lists the keys of a screen (`v-model:open`, `title`, `rows`, `closeLabel`); focus goes
  to Close on opening and back on closing, Escape closes it. `UiSlideDeck` now uses it for its key help.
- `UiLinkChip`: a link as a chip with an icon (a `brand` or the `icon` slot), an optional `label` and the address as
  visible text; opens in a new tab like `UiExternalLink`. `brandIcons`: github, gitlab and telegram marks copied from
  simple-icons (CC0), each naming the release it came from.
- `UiChipFilter`: chips filtered by a row of tabs (All plus one per group) with a polite detail line for the pressed chip.

- `useFormDraft` / `clearFormDrafts`: a form's draft kept in `sessionStorage`, read back as untrusted data (bad JSON or
  shape is ignored and removed), cleared when the form closes (`open`) and on sign-out (`clearFormDrafts()`).
- `UiImportDialog`: a two-step file import: the picked file is checked without writing, problems are listed by row
  (accessible list, capped by `maxErrors`), and only a clean file imports. The app supplies `check` and `importer`; a
  `help` slot carries the format help; shell texts `import*`.
- `UiPageHelp`: per-page help from one `PageHelp` definition (title, intro, sections): a top-bar help button and F1
  open a dialog with it, Esc closes it, a page without a definition shows no button; shell text `pageHelp`.
- `UiPasswordField`, `UiQuantityField`, `UiTimeField` and `UiDateTimeField` take `rules` and `validate-on` and join a
  `v-form` (`validate()`, `reset()`, v-model validity). Every shared field now follows `<v-form disabled>` and
  `readonly` (own attribute wins). `.ui-multiselect__button` keeps its look under a broad
  host `button` style.
- The package is publishable to npm as `@evocaslab/ui` (`private` removed, repository, homepage, public access and
  provenance set); `release.yml` has a `publish` job behind the repository variable `PUBLISH_NPM`, and every PR runs
  `pnpm publish --dry-run`. Nothing is published yet. Source (`.ts`/`.vue`) ships as before.

- `docs/components.json` carries a `types` map with the shape of every exported type that a prop or an event names
  (`DataTableColumn`, `PageSection`, `PageDetailStatus`, …), and composition hints (`useInsteadOf`, `neverCombineWith`)
  for `UiConfirmDialog`, `UiPageSettings` and `UiSettingsCard`.
- `UiAuditLog` / `useAuditLog`: optional `outcome` and `address` columns (`columns`), an Item ID filter
  (`entityIdFilter`), the app's own `extraFilters`, a CSV export button (`exportable`), click-to-filter on the actor and
  item type (`clickToFilter`), and a `blocked` slot for a refused read (`classifyError` returns `"forbidden"` or
  `"step-up"`). The request gains optional `entityId` and `extra`.
- Security panel fit: `UiMethod.created: true` marks a method set up with an unknown date (the row says "Set up", no
  date; it reuses the shell text `credMethodSetUp`); `UiTotpSetup` takes `bare` (no form, no button, so it fits inside `UiAuthCard`
  or `UiFormDialog` and the host's form submits; `v-model:code` still works); `UiSecurityPanel` takes
  `recoveryCodesLeft` (shows "Unused recovery codes: N" without the codes) and emits `revoke-others` from a "Sign out
  all other devices" button under the sessions list (shell texts `secRecoveryLeft`, `secSessionsRevokeOthers`).
- `docs/components.json`: the component catalog as data for agents (per component: purpose, props with type and
  default, emits, slots, and `useInsteadOf` / `neverCombineWith` hints read from `Use instead of:` and
  `Never combine with:` lines in the doc comment). Generated by `just demo-docs`, shipped in the package and linked from
  the docs site's `llms.txt`.
- Rules on the shared fields: `UiTextField`, `UiSelectField` and `UiDateField` take `rules` (the Vuetify array) and
  `validateOn`, join a surrounding `<v-form>` (`validate()`, `v-model` validity, `reset()`) and expose `validate()` and
  `resetValidation()`; a field without `rules` behaves as before. `useFieldRules` and `UiFieldRule` do the same for
  other inputs. Recipe for gating a submit: `docs/form-rules.md`.
- `UiMultiSelectField`: several choices as chips, with a keyboard-usable list of checkboxes and an array model.
- `UiNumberField`: a whole or decimal number with `min`, `max`, `step` and a numeric model. Shell texts `numberWhole`,
  `numberDecimals`, `numberMin`, `numberMax`.
- `density="compact"` and `hideLabel` on the text, select, multi-select, number and date fields (table cells), and
  `invalid` on `UiTextField`.
- `UiSignInFlow` has its own shell texts for the password field (`signInPassword`) and the second step's code field
  (`secondCode`), so both can be worded apart from the step-up dialog and authenticator setup. An app that provides only
  `credMethodPassword` or `totpCode` keeps its wording; the English defaults are unchanged.
- Shell texts follow a language change: `useShellText()` reads the provided texts when a component renders, so an app
  that provides a reactive config (`reactive({ text })`) and assigns `config.text` retranslates every mounted component
  at once, with no `:key` re-creation and no lost step in a multi-step flow. A plain config behaves as before.
- `UiCredentialList` and `UiSecurityPanel` take `renamable` (default `true`; `false` leaves Rename out), the panel takes
  `showSessions` (default `true`; `false` leaves the devices card out), and a `UiCredential` takes `detail`, a line
  under its name (the kind of key, for example).
- `UiBrand` takes `wordmark`: a wide logo that spells the name is shown alone, `logoSize` high and at most
  `--ui-brand-wordmark-max` (12rem) wide; the name stays for assistive tech.
- `UiChangePasswordForm`: the current password, the new one with its rules and repeat, the app's `change` call and its
  result, as one card. Shell texts `changePassword*` for it.
- `UiNav` takes `initialOpen`: `"all"` (the default, unchanged) or `"current"`, which starts with only the current
  page's group open. A choice remembered by `persistKey` wins, and a new current page opens its group without folding
  the others.
- `@evocaslab/ui/map`: `UiMap`, a themed map base over a tile URL and credit the app gives (dark mode, resize,
  translated zoom buttons), and `UiPointPicker`, which sets one point by click or keyboard. It needs the new optional
  peer `leaflet` (`^1.9.4`, and `@types/leaflet` to type-check); the root entry does not import it.
- `UiAddressSearch`: an address or place search field over the app's async search, with a keyboard-usable result list,
  loading, empty and error states and a credit slot.
- Shell texts `map*` and `search*` for them.
- `UiBrand` takes a `name` slot (a wordmark in the app's own font; the `name` prop stays the default) and `loader`
  (default `true`): with `false`, `busy` keeps the app's mark as it is and only sets `aria-busy`.
- `UiFileInput` takes `sizeUnits` (`binary`: 1 KB = 1024 B, so a 20 MiB `maxSize` reads "20 MB" in the limit line,
  the refusal and the file list) and `sizeLimitText` (rewords the size limit line, `{n}` is the size; `""` hides it).
  The default output does not change.
- `UiListPager` takes `mode="more"` for APIs that page by cursor: `shown`, `has-more` and `loading`, and a `loadMore`
  event, in place of page numbers. Shell texts `pagerLoadMore`, `pagerShown` and `pagerShownOne`. Numbered pages behave
  the same and their types still require `total`, `sizes`, `page` and `size`; with `mode="more"` they are optional.

## [0.68.0] - 2026-12-15

### Changed

- `UiFormDialog` on a narrow screen (under 480 px) keeps its actions in one row, wrapping only when the labels do
  not fit, and hides the keyboard hint, so the fields get the height.

### Added

- `UiConfirmDialog` and `confirm()` take `iconColor` for the title icon; a warning question tints its own icon.
- `UiThemeSwitch` and `UiLanguageSwitch` have test ids (`theme-switch`, `theme-switch-<mode>`, `language-switch`,
  `language-switch-<code>`) and follow a language change when the injected `text` is reactive or a getter.
- `useClientList` takes `loading` and `error` refs (as `useList` does): the list shows its skeleton and the error with
  Retry. A list column takes `align: "end"` (header and cells at the end edge with tabular figures, table layout).
  `UiConfirmDialog` and `confirm()` take `warning` for a risky but not destructive question: a warning icon and
  button, focus on Cancel.

- A compact list toolbar: `UiListToolbar` takes `:saved-views="false"` (no Views group), `:layout="false"` (no layout
  and layout options groups) and `compact` (views and layout in one "View" menu; Escape closes the innermost open menu).
  `UiViewMenu` takes `inline` (no menu of its own). A list whose `definition.layouts` leaves one layout has no Layout
  group any more.

- Docs site front door: the home page opens with what the library is, the install line and links to Getting started
  and the evocaslab docs; the page has a descriptive title, a favicon, and the public build adds `llms.txt` and
  `sitemap.xml`.

- "Manage views": `UiManageViewsDialog`, opened from the saved views menu, renames, reorders (buttons, no dragging
  needed), duplicates, sets the default and removes with Undo. With `shareTargets` on `UiListToolbar` a view is private
  or shared with one target; a shared view of another user (`SavedView.owner`, set by the app's store) is read-only.
  `SavedViews` gains `rename`, `move`, `duplicate`, `setScope` and `readOnly`; `Pins` gains `relocate`; new list texts in
  English, Ukrainian and Russian. A server store must keep the order it is given, return others' views with `owner` set
  and ignore changes to them. An app that implements `SavedViews`, `Pins` or all of `ListText` itself adds the new
  members.

### Changed

- Saving a view under an existing name keeps its place instead of moving it to the end. `views.remove` returns how to
  put the view back, or null. Removing the default view makes the first view in the user's order the default.

- `UiRelativeTime`, `relativeTime`, `shortDate` and the "Updated …" text of `UiRefreshButton` read a date-time string
  without an offset (`2026-11-02T11:55:00` or `2026-11-02 11:55`) as UTC, no longer as the viewer's local time. An app
  that passes local wall-clock strings adds the offset or passes a `Date`.

### Fixed

- The theme and language switches no longer shrink below their buttons in a crowded bar.

## [0.67.0] - 2026-12-10

### Added

- The sign-in flow level over the credential parts: `UiSignInFlow` (password or passkey, second step or first enrolment
  of a second factor, recovery codes), `UiTotpEnrol`, `UiPasskeyEnrol`, `UiRecoveryCodesStep`, and `UiStepUpHost` with
  `createStepUp`. The app passes the calls (`SignInApi`) and the error sentences; the library fetches nothing. New shell
  texts `signIn*`, `second*`, `enrol*` and `codes*`: an app that translates every `ShellText` key adds them.
- Every exported component now has a "Why" record (`src/<Component>.why.md`: why it exists, requirements with their
  test, accessibility, rejected alternatives), shown in `docs/components.md` and on the docs site
  (B-261209-ui-why-records-every-component). A component without a record fails the tests.

### Security

- `UiExternalLink` and the link of `UiScreenGuide` keep only relative, http, https, mailto and tel addresses; any other
  scheme (`javascript:`) becomes `#`.

## [0.66.0] - 2026-12-07

### Added

- `UiCopyButton` (B-261207-copy-button-label-and-focus): `text` shows words next to the icon (the accessible name
  contains them), `value` may be a sync or async function called on click (a throw or rejection is a failed copy), and
  `show-error` shows the failure text next to the button until the next click. The icon-only default looks as before;
  a click while a copy is still running is now ignored.
- Static layer (B-261206-ui-chart-static-element): `<ui-chart>` in the new opt-in `static/chart.js` and `static/chart.css`
  makes a server-drawn chart figure interactive without Vue: tooltip, legend toggles, arrow keys with a live readout and
  time zoom, the same behaviour as `UiChart`. Without script the figure is its SVG and a printable table. The core inside
  is compiled from `src/chart/core.ts` (`just release-chart-build`); both files are in the manifest.
- Docs site (B-261206-polish-docs-landing-toc): the home page describes the features in six cards with links into the
  pages, and every component page has a "Sections of this page" list of links to its sections (reachable by keyboard, wraps on
  a phone).
- Entry points `@evocaslab/ui/chart/core` (the pure chart renderer, no Vue, no DOM) and `@evocaslab/ui/chart`
  (`UiChart.vue`); each entry is tested to pull nothing outside its column and has a size budget
  (B-261205-ui-modular-entry-points).
- `.ui-field-row` (B-261206-polish-form-field-heights): put a field and a button in one row and the button sits on the
  box line, has the box's height (44 px, 56 px for the filled variant) and a 0.75 rem gap. Keep hints and errors out of
  the row's field. The form-fields demo shows both variants.

- `UiHelpHint` can show a picture (B-261204-ui-hover-video-preview): the new `media` prop (type `HelpMedia`: `poster`,
  `description`, optional `src`) puts a short muted clip or a still above the text. Loaded only on the first open; the
  poster shows under `prefers-reduced-motion` or when the clip fails; the description is required and always visible;
  a clip over 5 s loops and has a pause button (new shell texts `helpPause`, `helpPlay`; an app with its own full
  `ShellText` adds them). With media the bubble is a named group and the button has `aria-expanded`. Without `media`
  the hint is unchanged, except that focus moving into its own bubble no longer counts as leaving it.
- Rationale records (B-261205-ui-component-rationale-records): `src/<Component>.why.md` (front matter checked against
  `docs/why.schema.json`: why, requirements with their test, a11y, static twin, rejected alternatives) for `UiThemeSwitch`,
  `UiAboutPanel`, `UiCopyButton`, `UiLanguageSwitch` and `UiChartFrame`, shown as "Why" in `docs/components.md` and on
  the docs site (both from `demo/why.ts`);
  `tests/whyRecords.test.ts` fails a new component without a record (the 107 others sit in `tests/whyRatchet.json`, which
  may only shrink).
- Chart core and UiChart (B-261205-ui-chart-core): `renderChart(spec, rows)` draws bar, grouped bar, line, scatter and
  time series as an SVG string plus a data table (pure, no dependencies, JSON Schema `src/chart/chartSpec.schema.json`,
  contract fixtures in `src/chart/fixtures/`); `UiChart` shows it inside `UiChartFrame` with keyboard focus over points
  and a live readout, a tooltip, legend toggles and time zoom (drag, `+`, `-`, Shift + arrows). `POINT_BUDGET` (1000,
  from a measured redraw time, `docs/design/chart-core.md`) makes the core warn on dense data. Colours are the
  `--ui-chart-1` ... `--ui-chart-8` tokens. The static `ui-chart` element is a separate step.
- Command palette registry (B-261206-ui-command-palette-shared): `useCommands()` (register commands with id, label, group,
  keywords, keys, `when`, `run`; they leave with the scope), `createRecents` (recent commands first, in memory or
  localStorage), `useCommandPaletteKeys` (Ctrl/Cmd+K, and `/` outside fields) and `builtinCommands` (go to a page, language,
  theme, About, user panel, report a problem, labels from the shell text). `UiCommandPalette` gains group headings, fuzzy
  match, `when` filtering and a `recents` prop; `Command` gains `keywords` and `when`; ten new `palette*` shell texts.
- Brand kit finish (B-261203-ui-brandkit-readme-docs-registry): `brand/README.md` lists the kit files;
  `tests/brandLogo.test.ts` checks logo contrast on GitHub's light and dark page colours, the animated logo's size and
  dark/reduced-motion rules, and the README `<picture>`; the README masthead is regenerated (the stale CI badge is gone); the README install line names the current tag and links the hosted
  getting-started page.
- One shared theme module (B-261205-ui-static-layer-rest): `src/theme/themeCore.js` (plain ES2019) holds the theme
  rules; `theme.ts` imports it and `just release-static-build` inlines a copy into `src/static/ui.js`
  (`tests/staticBuild.test.ts` fails when stale), so `UiThemeSwitch` and `ui-theme-switch` use the same logic.
- README masthead (B-261203-ui-brandkit-readme-docs-registry, slice 2): the top block (logo in light and dark, the
  animated logo unless reduced motion is preferred, tagline, licence badge, links) is generated from the `masthead:`
  section of `dossier.yaml`; `dossier masthead --write` regenerates it, and the `check` workflow fails on drift, also on a docs-only change.

- UiAboutPanel / UiAboutDialog (B-261206-about-dialog-version-changelog): the page version is a headline with the build
  and date as a smaller line; new props `changelog` (`{ version, date?, items[] }[]`, type `ChangelogEntry`) and `appId`
  show "What changed": entries newer than the version last seen (local storage `ui-about-seen:<appId>`) first, older
  ones folded, an empty state for `[]`. New texts `aboutChangelog`, `aboutChangelogNew`, `aboutChangelogOlder`,
  `aboutChangelogEmpty`.
- Lists (B-261205-ui-refresh-paused-by-error): after three failed refreshes in a row auto-refresh pauses
  (`list.paused`); the toolbar shows "Paused: refresh failed" with a "Try again" button (new text `paused`; the button reuses `retry`), and a
  refresh that works resumes the interval. Decision: no new shared "editing" signal for forms; `list.editing` is that
  signal, and a form sets it while it is dirty.

- Static layer (Progress: B-261205-ui-static-layer, first slice): `@evocaslab/ui/static/ui.js` and `ui.css`, a
  framework-free layer for generated pages. Two light-DOM custom elements that enhance markup that already works:
  `ui-theme-switch` (radio inputs; same storage key and `data-theme` as `UiThemeSwitch`) and `ui-copy` (a button that
  copies a target's text). Under 12 KB of script (a test holds it), no dependencies, no network. Docs:
  `docs/static-layer.md`; demo page `demo/static-layer.html`.
- `@evocaslab/ui/static/manifest.json` (Progress: B-261205-ui-static-layer-rest): sha256 and size of the four static
  files so a vendored copy can be checked; `just release-static-manifest` regenerates it and a test fails when stale.
  `ui-copy` stays hidden until defined (`:not(:defined)`).
- Static layer `ui-about` (Progress: B-261205-ui-static-layer-rest): a button that opens a native `<dialog>` as a
  modal; without script the dialog's content shows inline. `ui.js` and the manifest changed with it.
- Static layer language picker (Progress: B-261205-ui-static-layer-rest): `ui.js` and `ui.css` now carry the same code
  and rules as `language-picker.js` and `language-picker.css`, so one script and one stylesheet cover the whole static
  layer. The separate files stay and still work; loading both is safe (`data-ui-lang-ready` on `<html>` stops a second
  start). A test keeps the copies equal.
- Docs site (Progress: B-261129-docs-live-example-states): `demo/registry.ts` pages may list `states`; `tests/demo.test.ts`
  fails when a listed state has no element marked `data-demo-state` in the page's examples. First slice: the banner
  (info, warning, error, dismissible), busy overlay (idle, busy) and list dashboard (widget error; loading, empty,
  no-results and error blocks of `UiListState`). Second slice: the form fields page (error, disabled).
- `themePanelInitScript(key?)` (Progress: B-261205-ui-advanced-theme-control, first paint): a blocking `<head>` script
  that paints the remembered `UiThemePanel` choice (theme, colour scheme and colour variables, light and dark OS)
  before the app starts; `UiThemePanel` and `applyStoredPanelValue` keep its cache (`<key>.paint`) current and Reset
  removes it. Like `themeInitScript`, a strict CSP needs the script's sha256 hash.
- `UiThemePanel` (Progress: B-261205-ui-advanced-theme-control, the kit part; adopting it in the apps is still open):
  a "Theme and colors" panel with light, dark or follow-system mode, nine named presets (each is light or dark and the
  mode filters the list), seven accent swatches with visible names, a custom accent and a custom background that are
  applied only when they read at WCAG AA (otherwise a polite warning and the nearest passing colour), a live preview and
  Reset to the brand default. `defaults` is a plain object (`preset`, `accent`, `allowedPresets`, optional `mode`) an
  app fills from its brand config; the choice is bound with `v-model`, remembered in `localStorage` under `storageName`
  and written to the page as `data-theme`, `color-scheme` and the `--ui-paper`, `--ui-surface`, `--ui-ink`,
  `--ui-muted`, `--ui-border-strong`, `--ui-primary`, `--ui-primary-text` and `--ui-on-primary` variables
  (`applyStoredPanelValue` applies the remembered choice at app start without the panel). Texts in English, Ukrainian
  and Russian through `locale`; `text` and `uiThemeConfigKey.panelText` override single strings. The contrast helpers
  (`contrastRatio`, `checkContrast`, `nearestPassing`) are exported too. `UiThemeSwitch` is unchanged.
- The auto-refresh interval is part of a saved view (B-261204-ui-saved-view-auto-refresh): `list.autoRefresh` (a
  `Ref<number>`, the `autoRefresh` option's ref when the app passes one) is saved with a view (`SavedLayout.autoRefresh`),
  applying a view that has one sets it, and changing it marks the view changed (`ViewChange` gains `"refresh"`, list
  text `changeRefresh`). A view saved before this keeps the user's current interval. `UiRefreshButton` takes `v-model`
  (seconds): then it only shows and changes the value and the app polls (the list does); without it nothing changes.
  A refresh the user starts is announced politely as "Updated 12:41" (a `role="status"` region, never on a timer tick).
  Hidden-tab pause, refresh on return and skipping a tick while a request runs already existed and now have tests.
  Decision: no "paused by error" state; a failed refresh marks the list stale and the next tick retries.
- `e2e/a11y-audit.spec.ts` and `docs/a11y-audit.md` (B-261129-a11y-audit-all-components): axe with contrast on every
  demo page's opened states (light and dark), Escape with focus return, and a Tab walk with visible-focus checks.

### Fixed

- `copyText` gives focus back to the element that had it after the textarea fallback (plain http, desktop webviews).
- `UiConfirmDialog` (B-261206-polish-dialog-action-row): its action row now has the same tint and top line as the
  other dialogs' (the rule missed it because the row sits inside the dialog's `<form>`).
  `e2e/dialog-action-row.spec.ts` checks the line and the body-above-row order in the confirm, form and details
  dialogs at 360 and 1280 px, also in forced colours.
- `UiSortChips` (B-261206-polish-list-toolbar): inside the list toolbar its chips and the "Add sort level" select keep
  the toolbar's 0.5 rem gap (they sat 0.25 rem apart); outside a toolbar the gap is unchanged.
  `e2e/list-toolbar-even.spec.ts` measures one height and one gap for every toolbar control at 1280 and 360 px.
- `UiListPager` (B-261206-polish-pagination): the row count, the page buttons and the page-size select keep at least
  1rem between them on one row (they sat 8 px apart); `e2e/pager-gap.spec.ts` measures the gaps at 1280 and 360 px and
  checks the page label on the first, a middle and the last page.
- Docs (B-261206-docs-examples-clip-popups): a menu that opens inside an example (the language picker) is no longer cut
  off by the example frame; `e2e/example-popups.spec.ts` opens the menus of the `locale` and `theme` pages at 375, 760 and
  1280 px.
- `UiFileInput` disabled or busy no longer fades the whole zone (opacity 0.6 pushed the hint text under AA contrast,
  found by axe on the new state examples, B-261129-docs-live-example-states): the zone keeps its text colour, gets a
  dotted border and `cursor: not-allowed`, and the disabled button dims itself.
- While any modal dialog is open (`MovableDialog`, `useModalStack`) the page behind it is `inert`: no focus, no clicks
  and out of the accessibility tree, so a screen reader no longer reaches the page's banner and sections beside the
  dialog's (B-261205-a11y-about-dialog-landmarks). Hand-made modals get it through `useModalStack`.
- The danger item of `UiContextMenu` is readable on a dark surface (its fallback red is now `light-dark(#b3261e,
  #ffb4ab)`).
- A field (`.ui-field`, so `UiQuantityField` too) in a content-sized flex row no longer collapses its input to 0 px: it
  keeps `min-inline-size: min(8rem, 100%)`.

### Fixed

- `UiListToolbar` (B-261206-polish-list-selection-and-view-button): from 820 px the folded "View" button of the layout
  options no longer shows as a stretched, row-high button next to the Views group; it shows below 820 px only, at the
  control height.

## [0.65.0] - 2026-12-05

### Added

- Shell v2 demo and matrix (B-261204-shell-v2-demo-and-release, shell v2 slice 8): the app-shell demo page has a menu
  mode switcher (full, compact, hover, hidden), a side switcher (start, end) and the phone tab bar from `navTabs`;
  `e2e/shell-matrix.spec.ts` shoots the frame at 320, 390, 768 and 1280 px in light and dark (both sides on every
  band, all four modes at 1280 px). __Migration__ for the shell v2 release: `menu="expanded"` and `menu="rail"` become
  `full` and `compact`; a menu between 600 and 1023 px is now the `hover` icon rail, not the drawer (set
  `bands.tablet` to the desktop edge to keep the old layout); the `aside` around the menu is a `div` (a test that
  selects `aside` selects the `nav` landmark instead).
- `UiStaleTabNotice` (B-261205-stale-tab-notice): a polite `role="status"` notice that the tab's data is older than the
  server's, with Refresh and Dismiss (`refresh` / `dismiss` events; `message`, `refreshLabel`, `dismissLabel` props). It
  never fetches; Dismiss lasts until `stale` goes false and true again.
- `UiSecurityPanel` (B-261205-security-panel): the account-security section as three `UiSettingsCard`s (sign-in factors
  with `UiCredentialList`, signed-in devices, recovery codes with `UiRecoveryCodes`) under the second-factor banner;
  props only, events out (`revoke-session`, `generate-codes`, and the parts' own), an empty sentence per section
  without data, and slots `factors`, `sessions`, `recovery`. New exported type `UiSession`, shell texts `sec*`.
- `UiUserMenu` panel v2 (B-261204-user-panel-v2, shell v2 slice 5): the panel follows one order (identity, access
  summary, account slot, preferences, Help, versions, update prompt, Sign out). New `access` prop (`{ groups,
  permissions }`: group chips and an "N permissions" disclosure), Help rows that show when their event has a handler
  (`@shortcuts`, `@about`, `@report`; `shortcutsKeys` is the hint), `placement="menu"` and `compact`. New shell texts
  `userGroups`, `userPermissions`, `userShortcuts`, `userAbout`, `userReport`. `UiAppShell` takes
  `userPlacement="bar" | "menu"`: `menu` puts the `user` slot in the menu foot on desktop (its slot props are now
  `placement` and `collapsed`; pass them to `UiUserMenu`). On a phone the bar's panel spans the width. All additive;
  the default stays the bar.

- `toastErrors(history, max = 5)` (B-261204-problem-report-toast-errors): turns the error lines of
  `useToasts().history` into the problem report's "Recent errors" (oldest first, other kinds skipped); the
  problem-report demo uses it.
- "Report a problem" in the About panel (B-261204-problem-report, shell v2 slice 7): `UiAboutPanel` and `UiAboutDialog`
  take `reportable` (the app passes `problemReportAvailable({ submit, issueUrl })`) to show the button, which emits
  `report` for the app to open `UiProblemReport`, and `source` (a `ProblemReportSource`) so "Copy diagnostic info"
  copies `buildProblemReport(source).text` (secrets redacted) in place of the version rows. Without either, nothing
  changes. The user panel's Help row ("Report a problem", shown when the app listens for `@report` on `UiUserMenu`)
  landed with user panel v2, which completes the four entry points.
- Shell bands, `side` and the tab bar from the menu definition (B-261204-shell-bands-and-side, shell v2 slice 1):
  `UiAppShell` has three width bands (`bands`, default `{ tablet: 600, desktop: 1024 }`; `breakpoint` stays as the alias
  of `bands.desktop`). __Behaviour change:__ from 600 to 1023 px the menu is now the `hover` icon rail in the page, whatever
  the saved mode (it was the drawer): hover (150 ms / 300 ms) or keyboard focus widens it over the page, Esc and a press
  outside close it; there is no menu button, pin or mode chooser on a tablet. A `hidden` menu stays a drawer there, and
  below 600 px nothing changes. To keep the old split set
  `:bands="{ tablet: 1024 }"`. New `side="end"` mirrors the menu with logical properties (the drawer slides in from the
  end side, a right-to-left language flips it back); the DOM and focus order are unchanged. `NavItem.tabbar: true` plus
  `navTabs(groups)` (at most five, a dev warning for more) and the new `tabs`, `tabActive`, `tab-icon` and `navigate`
  of `UiAppShell` build the phone tab bar from the same list as the menu (shell text `navTabs`: "Sections"); a `tabbar`
  slot still replaces it.
- About panel v2 (B-261204-about-panel-v2, shell v2 slice 6): `UiAboutPanel` (brand header with `logoSrc`, `tagline`
  and `mission`; the version rows; `detail="basic"` or `"full"` with extra `rows` for staff; "Copy diagnostic info" copies
  the rows as text; an `animated` logo can be replayed, and under reduced motion shows `stillSrc` with no replay
  button). `UiAboutDialog` shows it when given a `brand`. New exports `UiAboutPanel`, `buildAboutDiagnostics`, the types
  `AboutRow`, `AboutDiagnosticsInput`, and shell text `aboutReplay`, `aboutCopy`, `aboutStaff`.
- Docs site (B-261129-docs-nav-menu): the drawer groups the pages by the new `group` field of `demo/registry.ts`
  (collapsible groups, the current page's group open, search opens every matching group); the desktop drawer, hidden
  by a Vuetify `v-model` default, is shown again. No library change.
- Demo and docs site: example sources and the Getting started snippets are syntax-highlighted at build time
  (B-261129-docs-code-highlight; Shiki in the demo's Vite build, a dev dependency only, no runtime highlighter and no
  change to the package's `dependencies`). Token colours meet AA contrast in light and dark and follow the system
  colours in forced-colours mode (`e2e/code-highlight.spec.ts`); the Copy button still copies plain text.

- Shell menu modes and preferences (B-261204-shell-menu-modes-and-prefs, shell v2 slice 2): `UiAppShell` has four menu
  modes: `full`, `compact`, `hover` (icons that widen over the page after 150 ms of hover or at once on keyboard focus,
  with a pin that switches to `full`) and `hidden`. The foot's collapse row becomes a mode chooser (a disclosure over
  four radio buttons); `[` switches between the last two modes. The mode is remembered through a new `prefs` prop, a
  `ShellPrefsStore` (`read`, `write(value, version?)`, optionally async like `PinsStore`); the default
  `browserShellPrefsStore` uses `ui.shell.<key>.v2` and reads the v1 key `ui.rail.<key>.v1` once. New exports
  `useShellPrefs`, `browserShellPrefsStore`, `normalizeMode`, `DEFAULT_SHELL_PREFS`, the types `ShellMode`, `ShellSide`,
  `ShellPrefs`, `ShellPrefsStore`, `UseShellPrefs`, and shell text `navModeButton`, `navModeGroup`, `navModeFull`,
  `navModeCompact`, `navModeHover`, `navModeHidden`, `navPin`, `navModeShortcut`. __Migration__: `menu="expanded"` and
  `menu="rail"` still work but are deprecated aliases of `full` and `compact` (removed in a later minor); the shell's
  own collapse row (`data-testid="nav-toggle"`) is replaced by the chooser (`nav-mode`) when the shell is used.
- Roving focus, skip links and switchable shortcuts (B-261204-nav-roving-focus-and-skip-links, shell v2 slice 4):
  `UiNav` is one Tab stop (the last focused entry, else the current one, else the first); Up/Down/Home/End move over
  links and group buttons, Right opens a closed group or entry (focus stays) or moves into an open one, Left closes it
  or moves to the parent, and typing letters jumps to the next entry that starts with them. `UiAppShell` adds "Skip to
  menu" (text `skipToMenu`; it opens a closed drawer first; exposed `focusMenu`) after "Skip to content", and the menu
  wrapper is a `div` with `role="group"` instead of an `aside` (the `nav` is the landmark; a consumer or test that
  selected `aside` now selects `.ui-shell__rail`). The shortcut registry has `singleKeys` (single-key bindings can be
  switched off, WCAG 2.1.4; `UiShortcutsHelp` shows the switch, text `shortcutsSingleKeys`), and new `isSingleKey` and
  `ariaKeyshortcuts`; the shell's search button sets `aria-keyshortcuts` from `searchKeys`.
- Report a problem (B-261204-problem-report, shell v2 slice 7): `UiProblemReport` (dialog) and the pure
  `buildProblemReport()`, `problemReportFields()`, `issueLink()`, `redactSecrets()`, `tickedErrors()` and
  `problemReportAvailable()`. The report prefills app, version, page (only allow-listed query keys), user (email only
  when the app passes one), browser, viewport, language, time zone, colour scheme, reduced motion, time and optional
  recent errors; every field is a tick box; `token=`, Bearer, JWT and long base64 values become `[redacted]`. The app
  sends through its `submit(report)` callback (the library never posts); without it the dialog offers "Copy as text"
  and a prefilled `issueUrl` link, cut to 6000 characters with a note. `UiErrorSnack` takes `reportable` (a "Report"
  button, emits `report`) and `UiErrorPage` takes `"report"` in `actions` (emits `report`); both are off by default.
  New shell text `report`, `problemTitle` ... `problemCut` (override `problemTitle` to rename the dialog).

- `UiRelativeTime` shows the exact time on tap (B-261130-relative-time-tap-exact): a toggletip, so a phone, which has no
  hover, gets it. A tap or Enter/Space opens a `role="tooltip"` bubble in the given `timeZone`; a second tap, Escape or
  a tap outside closes it; a tap never reaches a clickable row around the time. The exact time is also the native
  `title` while the bubble is closed, and coarse pointers get a 44 px touch target without a layout change.
  __Behaviour change:__ the bubble is no longer `aria-hidden` (it is `role="tooltip"`, linked by `aria-describedby`
  while open).
- `UiStatCard` `variant="header"` (B-261130-stat-card-header-variant): the `icon` slot becomes a tonal avatar in a title
  row above the value; the accent reads `--ui-stat-accent`, `--ui-stat-attention-accent` (default `--ui-error`) and
  `--ui-stat-error-accent`; the avatar gets a border in forced colours. The default variant is unchanged (additive).
- Nav icons, children and badge roll-up (B-261204-nav-icons-nesting-rollup, shell v2 slice 3): `NavGroup` and
  `NavItem` take `icon` (a key for the new `group-icon` slot and the existing `icon` slot); an item takes one level of
  `items` (a link plus a toggle button with `aria-expanded`, not an ARIA menu; the parent of the current child opens).
  Badges have a `badgeKind` (`count` for a number, `dot` for text) and `rollUp: false` opts an entry out. A closed
  group, a parent with closed children and every group in the rail show the summed count (`99+` above 99, a dot when
  only dots are inside); the full number is in the accessible name ("Work, 5 new inside"), no live region. A child the
  user may not see adds nothing. New `rollUpBadges`, `capBadge`, `activeNavParentId` and shell text `navRolledUp`,
  `navRolledDot`, `navToggle`. A text badge without `badgeKind` is now shown as a dot (its text stays the screen-reader
  name); set `badgeKind: "count"` to keep showing it. Badges now have a border, so they stay visible in forced colours.
- `UiRelativeTime` shows the exact time on tap (B-261130-relative-time-tap-exact): a tap or Enter/Space toggles the
  `role=tooltip` bubble, a second tap, Escape or a tap outside closes it, `title` stays, the touch target is 44 px high
  and a click on the time does not reach a clickable row.
- Extra actions menu and cluster badge (B-261204-ui-extra-menu-on-right-click-and-long-press): `UiContextActions`
  (wrapper), `UiContextMenu` (role=menu at a point) and `useContextActions` (the triggers) open a menu of
  `RowActionItem`s on the right mouse button, a 500 ms touch long press (cancelled by movement) and the context-menu
  key or Shift+F10, with a visible "more" button as the always-available path; the browser menu is suppressed only on
  the opted-in element. `UiClusterBadge` shows a count (99+ cap) with the plural-aware sentence as its name and
  tooltip. New shell text keys `contextMenu`, `contextMore`, `clusterBadge`. Catalog page `context-actions`. Fits
  table rows, cards, map points and tags.
- `UiConfirmDialog` `guard` (B-261130-confirm-dialog-close-guard): an async guard is asked only once while it is pending;
  tests for every cancel path and a demo example (unsaved changes that ask a second question).
- Settings pages (B-261204-ui-settings-page-layout-and-saving): `UiSettingsCard` carries the one saving rule (`mode="auto"`
  saves on change with a visible "Saved" and Undo; `mode="explicit"` is an `autocomplete="off"` form with one Save, for a
  secret); `UiPageSettings` gains `dirty` with an "Unsaved changes" bar (`save`, `discard`), two columns of cards above
  1000 px and a section list that wraps long labels; `UiTextField` kind `newEmail` (`autocomplete="off"`); help text
  uses a muted colour at 14 px, no opacity; an "Account" example on the page-templates page. New text keys `save`,
  `saving`, `saved`, `undo`, `unsaved`, `discard` in `uiPageConfigKey`.
- `UiRelativeTime` shows the exact time on tap (B-261130-relative-time-tap-exact): a toggletip, so a phone, which has no
  hover, gets it. A tap or Enter/Space opens a `role="tooltip"` bubble in the given `timeZone`; a second tap, Escape or
  a tap outside closes it; a tap never reaches a clickable row around the time. The exact time is also the native
  `title` while the bubble is closed, and coarse pointers get a 44 px touch target without a layout change.
  __Behaviour change:__ the bubble is no longer `aria-hidden` (it is `role="tooltip"`, linked by `aria-describedby`
  while open).
- `UiPinnedLinks`: arrow keys, Home and End step between the pin links (B-261203-ui-pinned-pages-component); a test
  that Enter is left to the link, and tablet-width (768 px) baselines in light and dark (B-261204-pinned-links-arrows-tablet).
- Brand kit (B-261203-ui-brandkit-readme-docs-registry, slice 1): a dark-theme full logo used by the README through
  `<picture>` (the wordmark was dark on dark), and an animated logo that honours `prefers-reduced-motion`.

## [0.64.0] - 2026-12-04

### Added

- Concentric radii rule (B-261201-ui-nested-radius-tokens, first slice): `DESIGN.md` names the nested-corner formula
  and its floor; `tests/radiusLiterals.test.ts` keeps the count of literal radii in `src/` from growing; the card
  variant of `UiCollapsible` reads `--ui-card-radius` (fallback 8px, no visual change).
- `UiListToolbar` "More filters (n)" (B-261203-saved-views-panel-v2, slice 6): once some filters are hidden through the
  shown-filters chooser, its button reads "More filters (n)" with the number of hidden ones, else "Shown filters". A
  filter holding a value stays on, so a value is never invisible. New text key `moreFilters` (English, Ukrainian,
  Russian).
- `UiAppShell` hidden menu mode, reveal on hover (B-261203-ui-nav-hover-reveal-mode): wide, `menu="hidden"` leaves one
  menu button in the bar; hover (opens after 150 ms, closes 300 ms after the pointer left the button and the panel) or
  keyboard focus on it opens the full menu as an overlay that neither pushes nor locks the page. A tap or click
  toggles it (no hover on touch), Enter on a revealed panel keeps it open and moves in, Esc and a press outside close
  it, and no focus is trapped. Narrow it stays the modal drawer. Same `menu` value and stored setting as before.
  __Behaviour change:__ the wide hidden panel no longer draws a scrim or makes the page inert.
- `UiToastHistory` (B-261203-toast-history-popover): a "Notifications" button with a popover over `toasts.history`,
  newest first (kind in words, message, relative time, repeats), a Clear button, Escape closes and returns focus;
  shell text keys `toastHistoryEmpty` and `toastHistoryClear`.
- Toasts (B-261203-toast-adoption-in-apps, slice 1): `pushUndo(message, undo, { label, durationMs })` for a delete
  that can be reverted (10 s, one Undo), `history` and `clearHistory()` (the last 50 toasts, `historyMax`, kept after
  they close), the exported type `ToastRecord`, and the rules in `docs/design/toasts.md`.
- `UiListToolbar` has a bordered, labelled "Views" group (B-261203-saved-views-panel-v2, slice 5): the saved views menu,
  "Reset to default" and "Copy link" moved out of the Find group into `data-group="views"` with its own roving tab
  stop; Find keeps search, filters and chips. Shell text key `groupViews`. __Behaviour change:__ a test or app CSS that
  looked for those buttons inside `[data-group="find"]` now finds them in `[data-group="views"]`.
- The "Modified" badge of a saved view lists what differs (search, sort, filters, layout) and has a "Revert" button;
  `list.changes` and `list.revertActiveView()` (B-261203-saved-views-panel-v2, slice 4).
- `ListFilter.modes` and `list.filterApplies(key)`: a filter that names the layouts it works in is hidden from the
  filters panel and the chips in the others (not greyed), and the app leaves it out of its query while
  `filterApplies` is false; its value is kept for when the user returns (B-261203-saved-views-panel-v2, slice 3).
- `UiSavedViewsMenu` says in a toast when removing the default view made another one the default (text key
  `defaultMoved`, English, Ukrainian and Russian; B-261203-saved-views-panel-v2, slice 2). The default's star is now
  disabled (it is "the default"), since a default can no longer be cleared.
- Saved views always have a default (B-261203-saved-views-panel-v2, slice 1): `useSavedViews` makes the first saved
  view the default, and removing the default makes the oldest view left the default and sets `defaultChange`
  (the old and the new name, cleared by `dismissDefaultChange()`) so the app can say so.
  __Migration:__ `setDefault(null)` is ignored while a view exists, so an app that offered "no default" must drop
  that action; a list with views but no stored default now gets its first view as default when it opens.

- `UiPinnedLinks` collapses on a phone (R-2612031110-9ef1, B-261203-ui-pinned-pages-component): under 40rem wide, or with
  the new `compact` prop, the chips become one 44 px button named by the current pin (it truncates) that opens the list;
  Escape closes it. Wider screens are unchanged.
- Docs site (the demo, not the package; R-2612011241-a810): a getting-started guide at `#/getting-started`, a GitHub
  link in the header, "View source on GitHub" per example and per component, "Edit this page on GitHub" per page, a
  changelog link, a Copy button on every code sample (`UiCopyButton`), section ids for deep links
  (`#/<slug>#keyboard`) with scroll restore on back and forward, a skip link, and `/` to jump to the component filter.
  The theme switch is now the library's `UiThemeSwitch` with `useTheme` (light, dark or system, remembered), the
  tooltip the library's `UiTooltip`. `e2e/site-header.spec.ts` checks the theme menu opens in full below the app bar,
  the skip link and a section deep link.
- Docs site: the changelog as a page, `#/changelog` (CHANGELOG.md read at build time and parsed by the library's
  `parseChangelog`, no runtime fetch), with an id per version (`#/changelog#0.63.0`); the drawer links it beside the
  guides (B-261201-docs-changelog-page, R-2612011438-572f).
- Docs site: a "#" link beside each section heading of a component page ("Link to Keyboard"), so a section link can be
  copied; the home search also matches prop names (kebab or camelCase, "headingLevel" finds UiCollapsible) and event
  names, and lists matching guides (B-261201-docs-section-links-and-search, R-2612011438-572f).

### Fixed

- Docs site: a reader who chose dark no longer sees a light frame while the site loads: `theme-init.js` (the library's
  `themeInitScript`, served as a file so the site's `script-src 'self'` allows it) sets the theme in `<head>` before
  the first paint (B-261201-docs-theme-flash-and-changelog-page, R-2612011438-572f).

## [0.63.0] - 2026-11-30

### Added

- Toast actions: `useToasts().push({ message, actions: [{ label: "Undo", run }] })` shows a button per action before
  the close button; a click closes the toast and runs the action once (`Toasts.act`). A toast with actions is never
  merged with a repeat. New type `ToastAction`. For an app's undo bars.

## [0.62.0] - 2026-11-29

### Added

- `UiStatusBar` and `UiActivityLog` (R-2611291501-efba), plain Vue without Vuetify, to show what an app is doing.
  `UiStatusBar`: a row of "label: value" items with a tone icon each (busy spins unless reduced motion; ok, warning,
  error and neutral differ in shape), an `end` slot, and a polite `role=status` (`announcement`) and a `role=alert`
  (`alert`) present from the first render; a long label or value wraps instead of being cut, so the bar fits a phone
  at 200 % text. `UiActivityLog`: entries newest first with the level as a word and an icon,
  the time, source, message and a Details disclosure; a level filter radio group with counts, Copy log, Dismiss all
  errors and optional Clear; texts through `labels` over `DEFAULT_ACTIVITY_LABELS`. The store `createActivityLog`
  (push with replace by id, dismiss, `openErrors`, a `max` that never drops an open error) and `activityText` (the log
  as text for a bug report). New entry `@evocaslab/ui/activity` with these and `UiToastHost`, `createToasts`,
  `useToasts`, `UiCopyButton`, `copyText`, and `uiShellConfigKey` with `DEFAULT_SHELL_TEXT` (to translate the toast
  and copy texts): none of its imports reaches `vuetify` or `vue-router` (a test walks them), and both are now
  optional peers, so an app on this entry alone does not install them.

## [0.61.0] - 2026-11-29

### Added

- Desktop app pieces (B-261129-app-generic-pieces), for a page that runs in a Tauri shell or a browser:
  `createBackendCall` (`call(command, args)`: the shell's `invoke`, else an HTTP POST to `<baseUrl>/<command>`;
  command names, args and results typed by a map; failures are `BackendError` with `kind` command, http, network or
  decode; `shellInvoke`, `inDesktopShell`), `useFileDrop` (browser drop and picker files, or shell paths through a
  `shell` subscription, checked by the file rules; `checkPaths`, `pathMatchesAccept`), `usePersistedRef` (JSON in
  `browserStorage()`, memory when blocked, a value failing `validate` dropped), `createTranslator` (`t()` typed by the
  default locale's keys, per-key fallback, `{name}` placeholders; `fillPlaceholders`, `localeParityProblems`) and
  `expectLocaleParity` in `@evocaslab/ui/testing`. No Tauri package is a dependency: the bridge is read from
  `window.__TAURI_INTERNALS__`, or the app passes `invoke`.

- Stores: `SavedViewsStore.write` and `PinsStore.write` take an optional `version` and may return `{ version }`
  (`StoreWriteResult`). `useSavedViews` and `usePins` pass the last returned version on the next write; when the store
  refuses a stale write by rejecting, they set `error` and read the list again, so another device's change shows
  instead of being lost. A store that returns nothing works as before.
- Lists: "Shown filters" in `UiListToolbar` (with two or more filters) picks which filters the filters panel lists
  and in what order; a filter holding a value always shows. The choice is `ListPrefs.filters` (persisted, null = every
  filter), exposed as `list.shownFilters`, and a saved view keeps it in `SavedLayout.filters` (a view saved before
  shows every filter). `UiColumnsMenu` takes optional `title` and `resetText` props.
- Pins: `usePins(store?, { max })` keeps the pages a user pinned (toggle, rename, move, remove, `canPinMore`, `ready`,
  `busy`, `error`) over a `PinsStore` (`browserPinsStore` by default, the app's server store for every device); a
  failed write puts back the last list the store accepted. `UiPinToggle` is the pin button (`aria-pressed`; when full
  it is `aria-disabled` and its tooltip says why).

- View pins: `viewPinLocation(list, name)` gives `view:<list id>/<name>`, a pin that keeps a saved view's name, not its
  filters, so an edit of the view reaches the pin; `parseViewPin`, `applyViewPin(location, list)` (opens it on its
  list) and `viewPinAccess(location, list, views)` (`gone` once the view was removed, for `UiPinnedLinks`'s
  `isAccessible`). `UiSavedViewsMenu` and `UiListToolbar` take `pins`: each saved view gets a pin button and the form a
  "Save view and pin" button. `Pins.max` exposes the limit; new list texts `pinView`, `unpinView`, `saveViewAndPin`,
  `pinsFull` (en, uk, ru).

- `UiPinnedLinks`: the pins bar (a "Pinned pages" nav of link chips, each with a menu to rename, move earlier or
  later, and unpin; `aria-current` on the page shown now). With `isAccessible`, a forbidden pin is hidden and a gone
  one greyed with a "Remove them" notice; nothing is removed until the user says so. Ten new list texts (`pinsBar`,
  `pinMenu`, `pinRename`, ...) in English, Ukrainian and Russian.

- `encodeLocation` / `decodeLocation` and the `StoredLocation` type: the stored-location codec (a page id plus sorted,
  allow-listed query keys) for the start page, pins and saved-view links. `encodeStartPage`, `decodeStartPage` and
  `StartPageValue` stay as the same functions and type under their old names.

### Fixed

- `UiTabs`, `UiStartPageSetting`, `UiSetAsStartPage` and `RouteAnnouncer` import their CSS from a file
  (`tabs.css`, `startPageSetting.css`, `setAsStartPage.css`, `routeAnnouncer.css`) instead of a `<style>` block, so a
  webpack build (which reads `sideEffects` without the `?vue&type=style` query) no longer drops their styles. No
  component keeps a `<style>` block (`tests/treeShaking.test.ts`).

## [0.60.0] - 2026-11-29

### Added

- `UiColumnsMenu` reorders columns: each shown column has "up" and "down" buttons (named "Move {column} up/down",
  focus follows the moved column), and `v-model` now holds the shown keys in the user's order; render the table's
  columns in that order. A hidden column is listed after the one before it in `columns`, so showing it puts it back
  there. New text keys `columnMoveUp` and `columnMoveDown` (en, ru, uk). A consumer whose model is already in
  `columns` order sees no change until the user moves a column.

### Fixed

- Repo tooling: `just release` accepts HQ's gate pass for the exact tree (`hq q-gate-cached`, the pass a
  `repos-ship` left) when this checkout has no local record, so a release after a ship no longer needs a second
  `just q-check` (`scripts/release/gate_passed.sh`).
- Repo tooling: `just q-integrity` counts `expect.poll(`, `expect.soft(` and `expect.element(` as assertions, so
  turning a one-shot `expect(` into a poll no longer reads as an assertion removed.

## [0.59.0] - 2026-11-29

### Added

- `UiAuditLog` and `useAuditLog`: the activity log every app shares, built on the list parts (`UiListToolbar`,
  `UiListView`, `UiListState`). An app adapter gives a cursor-based `fetch` (filters, time range and cursor in; rows,
  facets and the next cursor out), action and item-type labels (a function or a map) and `itemHref` (a link, or
  undefined for a plain label). Shows the time in a given zone (`<time datetime>`), who, action and item, details on
  demand per row, facet filters with counts (actor, action, item type) and a time range, Load older entries, and the
  loading, empty and error states. New shell texts `audit*` (English defaults) (B-261127-ui-audit-log-component).
- Demo: one data boundary (`demo/data/`) and a dev-only `?data=worst|empty|one` switch that swaps every example's
  records for the worst-case fixture (catalogue: `docs/worst-case-data.md`), off in the public docs build; the
  `e2e/worst-case.spec.ts` check opens every page with it at 320 px and 200 % text (B-261128-ui-worst-case-demo-data).

### Fixed

- `UiRelativeTime` shows the exact date and time in a bubble on keyboard focus and on a tap, not only as a hover
  `title`; Escape closes it (only while open). The `title` attribute is gone: the accessible name keeps both forms
  (B-261128-relative-time-keyboard).
- `UiUserMenu` shows the initials when the avatar image fails to load, like `UiAvatar`, and tries a new `avatarUrl`
  again; it showed a broken image before.
- The row actions menu (`UiRowActions` as a menu) sizes its open panel to its labels (capped at 20rem): at 200 % text
  it stayed as narrow as the table column and cut "Assign to me", "Close" and "Delete" past their buttons.

- `UiErrorSnack` and `UiBanner` keep their live region (`role="alert"` / `role="status"`) in the page while empty or
  hidden and fill it, so screen readers that skip a region inserted with its text announce the first message too
  (B-261128-persistent-live-regions). No API change; the region is a new outer `.ui-snack-region` /
  `.ui-banner-region` element, and attributes such as `class` still go to the visible `.ui-snack` / `.ui-banner` box.
- `package.json` `sideEffects` is `["**/*.css"]` instead of `false`: the CSS files a component imports for their side
  effect (`import "./shell/shell.css"`) are marked as side effects, so a bundler that honours the field for CSS
  (webpack, esbuild) keeps them; Vite already kept them. A new check, `tests/treeShaking.test.ts`, bundles a consumer
  that imports two components from `@evocaslab/ui` with Vite and asserts that the unused components and their CSS are
  dropped and the used components' CSS (an imported file and an SFC `<style>` block) stays
  (B-261127-ui-tree-shaking-check).

## [0.58.0] - 2026-11-28

### Fixed

- Forced colours (Windows contrast themes): a selected, current, pressed or checked state no longer vanishes when the
  browser replaces its tint with `Canvas`. The current nav and tab-bar link, the selected tab, pressed chart, list,
  chip and set-as-start-page buttons, the checked choice segment and the selected calendar day paint the system
  `SelectedItem` colour (with `SelectedItemText`), their focus ring moves outward so it stays visible, today's date
  keeps a border and a selected table row gets an outline. No change outside forced colours.

### Added

- Elevation variables `--ui-shadow-raised` (tooltip, help hint, toast, error snack, tab-bar action),
  `--ui-shadow-overlay` (menus, sheets, the app-shell drawer) and `--ui-scrim` (drawer backdrops), and
  `--ui-avatar-fg` (`UiAvatar` text). Each falls back to the old value, so nothing changes until an app sets them
  (DESIGN.md "Elevation and shapes").
- Guards: `tests/forcedColors.test.ts` (every tinted selected-state rule has a forced-colors rule in its file),
  `tests/rawColours.test.ts` (no raw `#hex`, `rgb()` or `hsl()` outside a `var()` fallback, with a short reasoned
  allow list), `e2e/forced-colors.spec.ts` (tab bar, tabs and theme choice paint `SelectedItem` in a real browser)
  and `e2e/reduced-motion.spec.ts` (with `prefers-reduced-motion: reduce`, no `ui-` element on any demo page keeps a
  transition or animation over 10 ms).

## [0.57.0] - 2026-11-28

### Added

- `UiCollapsible` slot `actions` (scoped `open`): buttons or links in the header row beside the trigger, rendered
  outside the trigger button and outside the `h<n>` heading, so they never toggle the section and their names are not
  part of the heading. With the slot, the heading and the actions sit in a `.ui-collapsible__bar` flex row (the
  trigger takes the free width, the actions keep theirs); the `card` variant tints the whole bar. Without the slot
  the markup is unchanged.
- `UiFileInput` prop `dropAnywhere` (default false) and event `dragging` (boolean). With `drop-anywhere`, a file drag
  anywhere on the page is accepted: `dragover` with files is cancelled (the browser never opens the file in place of
  the page), a drop outside the zone goes through the same accept, size and count checks, and the zone shows its
  drop state while files are dragged over the page. Disabled or busy, the drop is still cancelled but adds nothing.
  `dragging` is true when a file drag enters the page (without `drop-anywhere`: the zone) and false when it leaves the
  window, is dropped or ends, for an app's own full-page overlay. The document listeners go on unmount.

## [0.56.0] - 2026-11-28

### Changed

- History restarted: this repository starts from one commit with this release. Earlier versions (0.1.0 to
  0.55.0) and their tags are not in it, so an app that pins an older tag moves its pin to `v0.56.0` (no code
  change: the package is the same as 0.55.0 plus the entries below). Their notes are folded into
  "History before 0.56.0" at the end of this file.

### Added

- Public docs site at <https://docs.evocaslab.com/ui/>: the demo, built and deployed to GitHub Pages by
  `.github/workflows/pages.yml` (SHA-pinned, deploy job only with `pages: write`), with a meta Content-Security-Policy,
  canonical link and referrer policy added when `UI_DEMO_SITE_URL` is set; `scripts/docs/check_site.sh` checks the
  output. `SECURITY.md` (private vulnerability reports) and `scripts/boundaries.sh` (the `docs/boundaries.md` rules,
  run by `dossier check`). CI runs on GitHub-hosted runners only. No change to the package.
- `useNativeDialog` option `persistent` (a boolean, ref or getter; default false): Escape and a backdrop click no
  longer close the dialog (it gets `closedby="none"` and its `cancel` event is cancelled); a button, `close` or the
  flag still do.
- `installDialogStandIns`: `close` returns focus to the element that had it before `showModal`, as a browser does, and
  Escape leaves a dialog with `closedby="none"` open.
- `e2e/native-dialog.spec.ts`: the demo's native dialog in a real browser (focus moves in, Escape closes it, focus goes
  back to the opener). The demo example's template ref no longer shares its name with a setup binding, which broke
  the page in the browser.
- `UiSelectField` takes number values: `UiSelectOption<T extends string | number>`, and the model keeps the option's
  type (a picked `10` comes back as the number `10`, not `"10"`). Object values are not supported: use an id.
- `UiDateField` calendar: the days of the months before and after fill the grid's edges, muted, out of the tab order
  and hidden from screen readers; a click on one shows its month. The doc comment names the Ukrainian shell texts
  ("Вибрати дату", "Попередній місяць", "Наступний місяць", "Закрити").

### Fixed

- `UiScreenGuide` now reads the stored hide choice on mount instead of in setup. A server-rendered page shows the guide
  and hydrates without a mismatch, and a hidden choice applies before the first paint. A test that mounts a guide with
  a stored "hidden" choice now needs `await nextTick()` before it asserts.
- `UiSelectField` `variant="filled"` with the `end` slot or `help`: the label no longer runs under the chevron.
- The submit hint of `UiFormDialog` and `UiAuthCard`, and the dialog title's subtitle, now set their own type size.
  They used Vuetify typography classes: `text-caption` (gone in Vuetify 4) and `text-body-medium` (missing in
  Vuetify 3). So each was unstyled on one of the two majors in the peer range. A test now fails on any such class in a
  component. The demo and the tests now run on vuetify 4 and vue-router 5.

## History before 0.56.0

Versions 0.1.0 to 0.55.0 (November 2026) were released from an earlier history that is not part of this
repository. In short, they built what the library is today:

- Plain HTML and CSS components that work with or without Vuetify: fields (text, number, quantity, date, time,
  colour, select, password with generator and strength meter), dialogs (form, confirm, typed confirm, native
  dialog helpers), menus, tabs, chips, avatars, copy buttons, relative time, snackbars and a chart frame.
- The list engine: data table, pager, load-more, selection bar with bulk actions, filters, grouping, layouts
  and saved state, with client-side and server-side rows.
- The app shell: navigation, user menu, theme and locale choice, bottom tab bar, screen guide, keyboard
  shortcut registry, server-version and stale-tab prompts, and Ukrainian and English shell texts.
- Credential parts: sign-in card, passkey buttons, TOTP setup, recovery codes and the step-up dialog.
- Page layouts (list, detail, form, dashboard, settings) and a command palette.
- Accessibility and keyboard tests for every component (axe on each mount, focus and key handling), the demo
  app with generated component docs, and visual baselines in a real browser.

Several components were shared from the apps that use the library, which then dropped their local copies.

[0.56.0]: https://github.com/evocaslab/ui/releases/tag/v0.56.0
