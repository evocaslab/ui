# Page layouts from a phone to a wide screen, and heavy data

Design note for B-270102-layouts-from-phone-to-wide-screen-and-heavy-data, 2027-01-02. Read from the code at `11b94dd1`; no browser was run. "To measure" marks what needs a screenshot or a timing. Extends [app shell v2](app-shell-v2.md), [map base](map-picker.md), [chart core](chart-core.md) and [decision 0002](../decisions/0002-list-engine-v2.md), which already reserved the `@evocaslab/ui/layouts` entry.

## 1. What exists, and the gaps

The parts are there: a shell with three width bands and a tab bar, a list engine (table, cards, board, map, calendar), virtual table rows, page templates, map, chart, diagram, command palette and shortcut help. The gaps are between them.

| # | Gap | Where (`src/`) |
| --- | --- | --- |
| 1 | Width rules read the window, never the part's own box. A list in a narrow pane on a wide screen still draws a wide table | `UiListView.vue:383`, `lists/lists.css:63`, `static/pages.css:50` |
| 2 | List and side are always half and half, with no drag or memory. The side is not sticky, so a long list scrolls the map away | `lists/lists.css:60-62` |
| 3 | The open row is private to the list: Back cannot close it, a link cannot open it | `UiListView.vue:408` |
| 4 | Enter on a table row does not fill the side pane; only a click does | `UiListView.vue:457`, `:465-471` |
| 5 | Rows are not links: no "open in a new tab" | `UiListView.vue:589-603` |
| 6 | On a phone the table becomes cards, and cards draw every row: 10,000 rows, 10,000 cards | `UiListView.vue:391`, `:425` |
| 7 | The map beside a list gets one page of rows, not all matches | `UiListView.vue:713` |
| 8 | `UiMap` has no points or groups; each app writes them | `UiMap.vue:20-34` |
| 9 | List and chart keys are outside the shared shortcut list; its help and "single keys off" switch miss them | `lists/listKeys.ts:19`, `UiChartFrame.vue:63` |
| 10 | The page header is always an `h1`; list beside detail gives two | `UiPageHeader.vue:55` |
| 11 | The demo shows examples inside a card, so no whole page can be judged | `demo/src/DemoPage.vue` |

To measure: unused space at 1920 px; a large diagram at 390 px.

## 2. Layout model

| Option | Gives | Makes harder later | Undo |
| --- | --- | --- | --- |
| A. Layout components that measure their own box | No layout CSS in apps; works inside any pane | New public parts to keep stable | Medium: a breaking release |
| B. A page composable, markup in the app | Small library change, most freedom | Each app writes grid, separator and focus again; fixes do not reach them | Hard: copies live in apps |
| C. Regions in the app shell | One frame for all | The shell must know pages; app-shell-v2 leaves detail panels to the page | Hard: every app's frame |

**Recommendation: A.** The deciding constraint is the item's outcome: two apps with no layout CSS of their own. B cannot meet it, and C contradicts app-shell-v2.

**Reading the width.** One composable, `useRoom(element)`, measures the box with a `ResizeObserver`. Container queries alone are not enough: the list changes its markup (table to cards), not only its style. They may also trap the filter sheet, which is `position: fixed` (`lists/lists.css:210`), in older browsers (to check). Use them only for small boxes with nothing floating inside.

**Parts.** `UiSplit` has a main and a side slot. Both show when both minimums fit (default 360 and 400 px); otherwise one shows. `UiListDetail` adds the route rules below. The list's map, calendar and pane views use `UiSplit` inside, so their API stays.

| Page | Phone | Wide |
| --- | --- | --- |
| List only | cards, filter sheet, tab bar | table, more columns |
| List and detail | one page each | side by side |
| List and map or chart | two tabs, list first | side by side, side sticky |
| Dashboard | one column, most important first | grid; a chart may take two columns |

**Sizes.** Drag the separator, or focus it and use arrows, Home and End; Delete resets, as column resizing does today. The size is a share, kept in the browser as `ui.split.<key>.v1`; an app may pass its own store.

**Routes and Back.** Each item has one address, `/jobs/12`, a child route of `/jobs`. The list stays mounted and its query stays in the address.

- The address says what is open; the width says how. Resizing or turning a phone never navigates.
- Opening from the list is a `push`; moving to another row with the pane open is a `replace`. One Back always returns to the list.
- Close acts as Back, or goes to `/jobs` after a direct link.
- A direct link shows list and item on a wide screen, the item with a link to the list on a phone.
- A missing item says "not found" in the pane. Unsaved edits ask first (`useUnsavedGuard`).

## 3. What a wide screen adds

More columns, a pane beside the list, several items read quickly, key hints on buttons. **Rule: nothing needed is only there.** An extra column is also on the card or detail page, a pane is also a page or tab, a key also has a button. Test: one task list passes at 390 and 1440 px.

The general form of this rule is in the practices repo, page `web-ux`, section "Layout" (added 2027-01-02, `12851ca`).

- **List:** today's keys stay (`j`/`k`, Enter, `x`, `/`, `?`).
- **List and detail:** Enter opens and moves focus to the item's heading. Esc closes and returns focus to the row. With the pane open, `j`/`k` moves the row and the pane follows after 150 ms; focus stays in the list.
- **List and map:** Enter on a row centres its point. Points are not Tab stops; the list is the keyboard way to the same items.
- **Dashboard:** Tab follows the markup, which is the visible order.
- **Separator:** one Tab stop, only when both panes show. If a resize hides the focused pane, focus moves to the visible pane's heading.

The pane is a labelled region with an `h2`.

## 4. Heavy data

Timings follow machine load, so they stay in `*.perf.ts` (`just q-perf`) and print the load. The gate tests counts only. Phone runs use 390 px and Chrome's 4 times slower processor setting. "Proposed" limits are to measure.

| Case | Limit | Test |
| --- | --- | --- |
| Table, 10,000 rows | existing: 60 fps, filter under 100 ms, under 200 rows drawn | `list-perf.perf.ts`; row count also in the gate |
| Cards, 10,000 rows, phone | 200 cards, then a "Show 200 more" button; filter under 200 ms. Measured 2027-01-02 (hosted Linux runner, load 1.6): first 200 cards 1.3 s after opening the page, 200 more in 118 ms, filter 162 ms | gate: card count; `list-perf.perf.ts` |
| Map, 5,000 points | at most 400 markers (80 px groups); regroup under 50 ms, phone 200 ms; pan at 60 fps. Measured 2027-01-02 (hosted Linux runner, load 1.4 to 1.7): desktop 56 markers at most, regroup 27 ms, pan 59.9 fps (95th percentile frame 16.7 ms); phone 35 markers, regroup 34 ms | gate: marker count at three zooms; `map-points.perf.ts` |
| Chart | 1,000 marks (chart-core.md); above it, group on the server or draw a canvas chart in `UiChartFrame` | existing |
| Diagram, 200 boxes, phone | controls under 1 s; a tap, step or zoom under 200 ms; focus plus arrow key (two actions) under 400 ms. Measured 2027-01-02 (hosted Linux runner, load 1.4): controls 163 ms, tap 128 ms, step 153 ms, zoom 138 ms, focus plus arrow 315 ms | `diagram-boxes.perf.ts` |

A button, not endless scrolling, keeps what follows the list reachable. The map takes its own `points` (all matches: id, place, name), not the list's page. A group that cannot open further reports its ids, so the page can filter the list.

## 5. Look

Layouts use the text classes and gaps of `look.css` and its dropped-class check (B-270102-text-rules-and-check-for-dropped-classes), both on main, and add no sizes of their own.

- **Icons by meaning.** `UI_ICONS` has 27 meanings, but 13 components still draw text signs (`▲ ▾ ⋮ ✕ ↑`), and shell and activity keep private copies. Move all into `UI_ICONS`; a test refuses text signs.
- **Colour.** Roles only. The accent marks the main action, open row and chosen point; the row also has an edge bar. Map groups are neutral.
- **Focus.** The shared ring, inset inside panes.
- **Contrast.** Text 4.5:1, separator and markers 3:1, in both themes and over real tiles.
- **Motion.** Panes do not slide; dragging follows the pointer.

## 6. Slices

Each example page is one file in `demo/full/`, found by a glob. One spec opens all of them at 390, 768, 1440 and 1920 px, light and dark.

1. **Full-page demo with the list page (s).** Needs nothing. `demo/src/` (router, App, HomePage), `demo/full/List.vue`, `e2e/full-pages.spec.ts`, `scripts/quality/e2e.py`.
   - `#/full/list` opens on a phone with shell, cards, filters and tab bar, without the demo frame; the home page links to it.
   - No sideways scrolling at four widths; axe passes in both themes.
2. **`useRoom` and `UiSplit` (m).** Needs 1. New `src/layouts/`, `package.json`, `demo/full/Split.vue`.
   - Panes stand side by side only when both fit, also in a narrow box on a wide window.
   - The separator works by pointer and keys; the size survives a reload.
3. **The list reads its own width (m).** Needs 2. `UiListView.vue`, `UiViewMenu.vue`, `lists.css`, `listDefinition.ts`.
   - In a 500 px pane on a 1920 px window the table shows as cards.
   - The side stays in view; a column can appear from a given width.
   - The changelog has a Migration line.
4. **`UiListDetail` (m).** Needs 2. `src/layouts/`, `UiPageHeader.vue`, `UiPageDetail.vue`, `demo/full/ListDetail.vue`.
   - After five items, one Back returns to the list at 390 and 1440 px.
   - A direct link and a resize keep the item open; the page has one `h1`.
5. **Map points (m).** Needs 2. `UiMap.vue`, `src/map/`, `demo/full/ListMap.vue`, `e2e/map-points.perf.ts`.
   - 5,000 points draw at most 400 markers; timings are added here.
   - Choosing a row marks its point, and the reverse.
6. **Dashboard page (s).** Needs 1. `static/pages.css`, `demo/full/Dashboard.vue`.
   - One column at 390 px; the full width is used at 1920 px.
   - A chart can take two columns.
7. **Row links, Enter, following pane (m).** Needs 3 and 4. `UiListView.vue`, `listDefinition.ts`, `demo/full/ListDetail.vue`.
   - Ctrl+click opens an item in a new tab.
   - The list and detail page works by keyboard alone.
8. **Card limit (s).** Needs 7. `UiListView.vue`, `list-perf.perf.ts`.
   - 10,000 rows start with 200 cards; the button adds 200 and keeps focus.
   - Phone timings are added here.
9. **One shortcut list (s).** Needs 8. `listKeys.ts`, `useList.ts`, `UiListView.vue`, `UiChartFrame.vue`.
   - Help shows the page's list and chart keys.
   - "Single keys off" stops them too.
10. **Icons by meaning (m).** Needs 9 and the answer below. `icons.ts`, `UiIcon.vue`, the 13 components, `nav/ShellIcon.vue`, `activity/icons.ts`.
    - No text sign is left; the test fails on a planted one.
    - An app can swap each new icon.

**In parallel:** 2 with 6; then 3, 4 and 5. Slices 2, 4 and 5 each add lines to `demo/registry.ts` and `tests/entryBudgets.json`, so land them one at a time. Slices 7 to 10 share `UiListView.vue` and go in order.

After a release, one list-and-map app and one list-and-detail app move over.

## 7. Open choice

**Should all icons be filled, or outlined?** The kit's icons are filled shapes; `UiIcon` draws an app's own as outlines, so one screen can mix both. Once apps have drawn their sets, a change means redrawing them.

1. **Filled everywhere (default):** the kit stays; `UiIcon` also draws filled paths.
2. Outlined everywhere: the kit's 27 icons are replaced.
3. Mixed, as today: no work on style.

The answer changes only slice 10; slices 1 to 9 can start.
