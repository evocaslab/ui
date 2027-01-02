# Dashboards people can arrange and save

Design note for B-270102-dashboards-people-can-arrange-and-save (request R-2701021328-51e6), 2027-01-02. Read from the
code at `f4c71c02`, then checked by a second model with web research. Nothing here is built or measured yet. Extends
[page layouts](page-layouts.md), [chart core](chart-core.md) and [pins and saved views](pins-and-saved-views.md).

## Pictures

[`dashboards/mock.html`](dashboards/mock.html) (invented data) draws them:
`playwright screenshot --viewport-size=1440,900 --full-page "file://…/mock.html?v=a" a-1440.png`.

| State | Phone 390 | 1440 | 1920 |
| --- | --- | --- | --- |
| Reading | [view-390](dashboards/view-390.png) | [view-1440](dashboards/view-1440.png) | [view-1920](dashboards/view-1920.png) |
| A: edit on the page | [a-390](dashboards/a-390.png) | [a-1440](dashboards/a-1440.png) | [a-1920](dashboards/a-1920.png) |
| B: edit in a panel | [b-390](dashboards/b-390.png) | [b-1440](dashboards/b-1440.png) | [b-1920](dashboards/b-1920.png) |

The pictures place widgets with `grid-auto-flow: dense` and fixed spans. The build does not: see "Grid".

## Decision: A, edit on the page

| | A: controls on each widget | B: a panel that lists widgets |
| --- | --- | --- |
| Judging a size | where it applies | beside it; on a phone not at all, the panel covers the page |
| Noise while editing | high | low |
| Drag later | natural | needs a second place |

The maintainer is asked (hub question); A is the default, and the saved data is the same for both.

While editing, widget bodies are `inert` (a chart has its own arrow keys); headings stay outside.

## Data

```ts
type WidgetSize = "s" | "m" | "l" | "full"; // a preferred width, not a promise
interface DashboardWidget { id: string; title: string; kind: "figure" | "block"; sizes: readonly WidgetSize[]; size: WidgetSize; hidden?: boolean }
interface DashboardDefinition { id: string; widgets: readonly DashboardWidget[] } // their order is the app's default
interface DashboardLayout { v: 1; items: { id: string; size: WidgetSize; hidden?: true }[] }
interface SavedDashboard { name: string; layout: DashboardLayout; controls: DashboardControls }
```

The app gives the definition and one slot per widget id (`<UiDashboard>` inside `UiPageDashboard`); the saved data holds
ids and sizes only.

| Case | Rule |
| --- | --- |
| Saved id the app does not know | not drawn, a note says so, kept in storage (it may return) |
| New widget in the app | offered in the hidden row as "New", never inserted into a saved dashboard |
| Size the widget does not allow | its default size |
| Layout with a newer `v` | opened read-only, never overwritten |
| Reset | the draft returns to the app's layout; Save is still needed |

## Storage: one store for views and dashboards

Make the entry type a parameter: `SavedEntriesStore<E>` and an internal `useSavedEntries<E>`; `SavedViewsStore` stays as
`SavedEntriesStore<SavedView>`, so no app changes. Order, rename, undo, the write queue, version conflicts and the
default rule are already generic. The list-only parts stay with views: `query`, the page number, saved filters and
`SavedLayout`.

- **Trap:** the browser store drops entries it does not recognise when it reads, so the next write deletes them.
  Dashboards must keep unknown data as it is.
- The first saved dashboard becomes the default (the views' rule). The app's own dashboard stays a fixed first entry in
  the menu, so a user can always get back to it.
- `UiSavedViewsMenu` takes a whole list object. The shared menu is extracted after the running menu work lands.

## Grid: pack rows, never `dense`

`grid-auto-flow: dense` shows widgets out of their Tab order. A pure `packRows(items, columns)` instead fills rows in
order, starts a new row when the next widget does not fit or its `kind` changes (a figure is never stretched to a
chart's height), and shares the leftover columns across the row. Every row fills the width, so there are no holes.

| Own width | Columns | S / M / L / Full |
| --- | --- | --- |
| under 600 px | 1 | 1 / 1 / 1 / 1 |
| 600 to 1099 | 6 | 3 / 6 / 6 / 6 |
| 1100 to 1599 | 12 | 3 / 4 / 8 / 12 |
| 1600 and up | 12 | 2 / 4 / 6 / 12 |

No height steps: they bring holes back.

## Keyboard and screen reader

- Earlier / Later are always visible while editing: WCAG
  [2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) asks for a single pointer without
  dragging, which keyboard support alone does not give. Dragging is an extra (`UiDragHandle`).
- No grab mode: each press moves one place; Cancel restores everything.
- Size is a radio group named after the widget. At the ends of the order a button is `aria-disabled`, so focus stays.
  After Hide, focus goes to the next widget, or the hidden row.
- One `role="status"` says "Orders, position 3 of 7", "Orders, large", "Orders hidden".

## The bar and the address

`?d=My+morning&d.period=last-30d&d.cmp=prev&d.by=day&d.f.channel=web`

- Prefix `d.`: list widgets own `f.` and `page`. Only differences from the open dashboard are written; `d.cmp=none` turns
  a saved comparison off.
- Relative periods stay relative tokens; chosen dates stay fixed.
- The layout and the edit state are not in the address. An unknown `d` name shows a note and the default dashboard.
- One `useUrlState` for the whole page: two that change together can overwrite each other (to check).

## Charts and comparison

- **Bug to fix first:** the chart core drops rows without a value, so a line bridges the gap and a day with no rows
  vanishes. The full list of days is built before drawing.
- A stack with a missing value for a visible series breaks whole on that day ("no data", naming the series). A real zero
  is sent as 0. One day between gaps draws as a thin bar.
- Stacks scale from 0 to the totals, and restack when the legend hides a series.
- Today is lighter and hatched, and says so in text. Periods end today: a future day is not "no data".
- 3 series over 365 days pass the 1,000-mark budget: group by week.
- Comparison: the same number of days just before, dates shown, today left out of the change. With missing days on
  either side it says "not comparable"; from 0 it shows the absolute change. Matching weekdays can come later.

## Slices

One branch each; each test list is the Done-when of the slice.

1. **Missing days and stacked charts** (chart core, `UiChart`). A missing day is a gap in line, area and bar and a "no
   data" cell in the table; stacked area and stacked bar; today marked.
2. **Sparkline in `UiStatCard`**, with its data table and gaps. Needs 1.
3. **`packRows` and `UiDashboard`, reading only.** Property test: every order and size mix fills each row; demo page at
   390, 1440 and 1920 px, light and dark, axe.
4. **Generic saved-entries store.** The saved-view tests pass unchanged.
5. **`useDashboard` and edit mode.** Edit, save, reopen, reset by mouse and by keyboard alone; unknown widget. Needs 3, 4.
6. **The shared menu.** Needs 5 and the running menu work.
7. **The period bar and the address.** One setting drives all widgets. Needs 3.
8. Dragging, presentation mode, and "show as" in saved views: filed as their own items when 1 to 7 are on main.

## Sources

- Cloudscape
  [configurable dashboard](https://cloudscape.design/patterns/general/service-dashboard/configurable-dashboard/): removed
  widgets go back to a list, no confirmation on removal. Not copied: column offsets and row heights.
- GitLab [dashboard layout framework](https://docs.gitlab.com/development/fe_guide/dashboard_layout_framework/): one
  config object, one filter row that every panel obeys. Not copied: x/y positions and a grid library.
- [CSS grid and accessibility](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Grid_layout_and_accessibility).
- Plausible [comparisons](https://plausible.io/docs/compare-stats): today against the same hours, not a whole day.
