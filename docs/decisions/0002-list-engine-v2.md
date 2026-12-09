---
id: 0002-list-engine-v2
status: accepted
date: 2026-11-23
reopen_when: an app needs a list control the four toolbar groups cannot hold, or an optional entry must move into the core
---

# 0002: List engine v2: four toolbar groups, ordered sort levels, optional entries

Status: accepted (R-2611230024-aaae; design pass of a client app's list-engine item, R-2611221038-b21f).
Components: `UiListToolbar`, `UiFiltersPanel`, `UiViewMenu`, `UiSortChips` (catalog: [components.md](../components.md)).

## Context

The list engine (`useList`, `UiListToolbar`, `UiListView`) grew as one row of controls: search, a button per filter,
saved views, sort, layout, density and columns side by side. At about 1000 px it reads as one long line. A consumer app
patched it locally (three groups, one Filters panel, a View menu) and needs the shared library to hold the same parts.
The wishes behind this decision: one group for finding, sort by several fields, a layout switch and its options as
their own groups, clear filter state (count badge, removable chips, "clear all"), later joined views and charts.

## Considered options

Summary of the choices argued under Decision below.

| Option | Outcome |
| --- | --- |
| **State model and four toolbar groups in the library core, charts and joined layouts as optional entries** (chosen) | every app gets the same controls; an app pays for charts only when it imports them |
| Keep the consumer app's local copy of the toolbar | rejected: kept only as a fallback until the library release, never next to it |
| Everything, charts included, in the package core | rejected: every app would carry ECharts and the joined layouts |

## Decision

### D1: core state and toolbar in the library, heavy parts in optional entries

- The state model and the toolbar groups stay in the package core, so every app gets the same controls.
- Charts (Apache ECharts, imported per chart: bar, line, donut) and joined layouts (list plus dashboard or detail) are
  optional entries (`@evocaslab/ui/charts`, `@evocaslab/ui/layouts`): an app that does not import them pays nothing,
  and each entry has its own size limit in the gate. Neither is part of slice S1.
- One library release per slice; an app then bumps the tag in one commit. Growing an app-local copy is the fallback
  only until the bump, never both at once.

### D2: state model

- **Sort** is an ordered list of levels, `SortLevel[]` (`{ field, desc }`), with a definition flag
  `sortMode: "single" | "multi"` (default `single`, so existing apps keep working). One spelling for the URL and a
  server API: `sort=-updated_at,name` (a leading `-` is descending, a comma separates levels). It reuses the `-` form and
  the comma list of `f.status=a,b`, so there is no second syntax. A server whitelists the fields, allows at most 3
  levels and answers a repeat or an unknown field with a 422.
- **Group by** is a server concern (rows ordered by the group key plus a count per group) and a layout feature, not a
  filter. Not in S1.
- **Saved views** are `{ name, query: { q, sort[], filters, groupBy }, layout: { id, options } }` kept by a
  `SavedViewsStore` that may be asynchronous and server-backed (per user, a cross-device document); the browser store
  stays the fallback. A saved filter set (`q` and filters only) shows in the find group with its own icon and tone, never
  with the look of a filter button; a full view also stores sort and layout.
- **Layout registry**: a layout is data, `{ id, kind: "single" | "joined", parts, detail: "panel" | "modal" | "none",
  options }`. `options` lists what the layout supports (table: columns and density; cards: density and card size), and the
  fourth toolbar group shows only those. Joined layouts and the calendar register later; every part reads the same
  `list.query`, so a chart follows the filters by construction.
  Built in S5 (`definition.layouts`, `defaultListLayouts`): `{ id, label?, icon?, options }`, the default cards declare
  card size, sort and group by but not density (acceptance `layout_options_follow_layout`), and a saved view keeps
  `layout.options`; `kind`, `parts` and `detail` arrive with the joined layouts.

### D3: keyboard and accessibility

- Each toolbar group is a labelled landmark-like `role=group` (the find group is `role=search`); the group name is
  its accessible name and also a small visible caption.
- Target model: roving tabindex inside a group (arrow keys move within it, Tab moves between groups). S1 ships the
  labelled groups and native controls (one Tab stop per control); the roving focus is a later slice.
- Sort levels are reordered with buttons ("Move earlier", "Move later"), never drag-only, and the add control is a
  named "Add sort level" select, not a bare "+".
- Every chart needs a table alternative, and `prefers-reduced-motion` is respected. Active filters are removable chips
  in the find group, announced as a list named "Filters".

### Toolbar sketches

Wide (1280 px): four groups, one gap token (`--ui-list-gap`), one control height (`--ui-list-control-h`).

```text
+- Find -----------------------------------------+ +- Order --------------+ +- Layout ------+ +- Layout options ---+
| [ Search records...  ] [ Filters (2) v ] [Views v] | | Sort by 1. Name ^ [x] | | [Table][Cards] | | [Density] [Columns v] |
| (Status: Draft x) (Kind: Report x)  [Clear all]  | | [ Add sort level v ] | |               | |                    |
+-------------------------------------------------+ +----------------------+ +---------------+ +--------------------+
```

Narrow (390 px): groups stack; the two layout groups fold into one "View" menu; the filter panel opens below its button.

```text
+- Find ------------------------+
| [ Search records...         ] |
| [ Filters (2) v ] [ Views v ]  |
| (Status: Draft x) [Clear all]  |
+- Order -----------------------+
| Sort by 1. Name ^ [x]          |
| [ Add sort level v ]           |
+-------------------------------+
| [ View v ]                     |
+-------------------------------+
```

Filters panel (one disclosure, fields by kind):

```text
[ Filters (2) v ]
+------------------------------+
| Status      [x] Draft  [ ] Approved |
| Kind        ( ) Report ( ) Note     |
| Title       [ text field        ]   |
| Created     [ Last 7 days v ]       |
|             From [date] To [date]   |
+------------------------------+
```

Sort levels (multi mode):

```text
Sort by  [1. Name ^] [x]  [2. Updated v] [x]  [ Add sort level v ]
```

## Consequences

- One toolbar for every app; the consumer's local copy goes away at the bump. `UiListToolbar` keeps its exports and
  its `.ui-list__*` class names, so existing tests and styles keep working; new classes are `ui-toolbar*`,
  `ui-filters*`, `ui-viewmenu*`.
- The default text of the sort add control changes from "Add a sort level" to "Add sort level" and its empty option
  is that text instead of "+".
- Switching `sort` to `SortLevel[]` is a breaking change for the query type: it arrives with S2 (multi-sort end to end)
  as its own release with a Migration line.
- Roving focus, saved filters with their own look, the layout registry, joined layouts, charts and group by are later
  slices; each lands as its own branch with Vitest tests and a demo page.
