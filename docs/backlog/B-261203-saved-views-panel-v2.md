---
id: B-261203-saved-views-panel-v2
status: todo
requested: 2026-12-03
request: R-2612031433-8fbf
area: components
priority: 27
size: l
outcome: on a list page a user sees at a glance what is a view, what is a filter and what belongs to the saved view, always has one default view when any exists, and sees only the filters that apply to the current view
---

# Saved views v2: visual grouping, default-view rules, hidden and per-view filters

Maintainer request R-2612031433-8fbf (translated), with a screenshot of the JAS Bot targets page: the view picker
("View: Week"), view chips (`Week`, `test`, a "changed" badge), "Update" and "Save as new view" buttons, then a wide
filter row, where filters that only work in the calendar show the greyed hint "this filter works only in the
calendar". The page mixes four kinds of control at one level (page mode, saved views, filters, sort), with no border,
card or background to tell them apart. Wanted: group them visually; configure a view (hide some filters behind a
dropdown); hide filters that do not apply to the view; use the saved default view when the page opens; the first
saved view becomes the default; with at least one saved view there is always a default (auto-select another when the
default is removed). Applies first to the shared UI, then to JAS Bot
([B-261203-jasbot-saved-views-v2-adoption](https://github.com/auto-joint-lab/report-bot) in report-bot).

## Done when

- **Grouping:** the list header has three labelled zones with a border or card each: *Views* (picker, chips, changed
  badge, update and save-as), *Filters* (the active set, count of active filters, clear all) and *Display* (page
  mode, sort, columns). A user test: three people name which zone holds "saved views" and "filters" without help.
- **Default rule, in the component, not in the app:** the first saved view of a list is the default; when at least
  one view exists, exactly one is default; removing the default selects the next one (oldest first) and says so in a
  toast; the default is marked in the picker. Opening the list without a chosen view applies the default (also from the
  menu; supersedes the remembered "last used" only when no last used view exists).
- **Per-view filter set:** a view stores which filters are visible; "Configure view" opens a dropdown with check boxes;
  hidden filters sit under a "More filters (n)" dropdown, and a hidden filter that has a value still counts in the
  badge, so a value is never invisible.
- **Applicable filters:** a filter declares the page modes it supports; in other modes it is hidden (not greyed with a
  hint) and does not apply; the mode switch keeps its value for when the user returns.
- **Changed state:** the "changed" badge lists what differs from the saved view (hover) and has a "revert" action.
- Keyboard and tooltips by the repo's rules; the demo page shows all three zones with a long and a short filter set;
  unit tests for the default rules (first view, delete the default, no views) and a visual test per zone.

## Plan

1. Component and data model: `defaultViewId`, `visibleFilters`, filter `modes` (types and a migration note for apps).
2. Default rules with unit tests.
3. The three zones, "Configure view", "More filters", the changed badge.
4. Demo page, docs and the changelog; hand the adoption to report-bot.

## Not in scope

The filter builder with any combination of conditions (`B-261126-list-filter-builder`); sharing views between users.

## Open

- Decided (maintainer, R-2612031451-84f9, 2026-12-03): hidden filters belong to the view. The store already keeps
  "visible filters" in a view's `layout` (`src/lists/savedViews.ts`), so no new column.
- Where views live today: on the server, private to one user (report-bot `saved_views`: `query` and `layout` kept
  opaque, 50 views per list, no sharing). The maintainer asks whether views should be shared and managed: add a
  management slice (below) and decide the sharing scope there.
- The zone names in Ukrainian and English (copy review).

## Progress

- 2026-12-03 slice 1 (default rules in `useSavedViews`: first view is the default, always one, removal moves it to the
  oldest left and sets `defaultChange`, unit tests): landed with this item left open.
- 2026-12-03 slice 2 (the toast that shows `defaultChange` in `UiSavedViewsMenu`, the default's star disabled): done on
  `feat/saved-views-default-toast`. Left: "opening without a chosen view applies the default" check against the remembered last used view,
  the three zones, per-view `visibleFilters` and "More filters", filter `modes`, the changed badge with revert, demo
  page, visual tests, and the report-bot adoption item.
- 2026-12-03 slice 3 (filter `modes` and `list.filterApplies`; hidden in other layouts, value kept; test
  `tests/filterModes.test.ts`): done on `feat/filter-modes`. Left: the rest of the list in slice 2's line, minus `modes`.

- 2026-12-03 slice 4 (the modified badge lists the changes and has Revert: `list.changes`, `revertActiveView`): done
  on `claude/fill-261203-saved-views-panel-v2`. Left: the "last used vs default" check, the three labelled zones
  (Views / Filters / Display), a "More filters (n)" dropdown (today's "Shown filters" menu already stores the
  per-view set), demo page, visual tests, report-bot adoption, views management.

- 2026-12-03 slice 5 (the toolbar's bordered "Views" group: saved views menu, reset, copy link; Find keeps search and
  filters): done on `feat/saved-views-zones`. Left: the "last used vs default" check (the toolbar keeps no last-used view
  today, so only the default applies), the "More filters (n)" dropdown, demo page for the long and short filter sets,
  per-zone visual tests, report-bot adoption, views management.

- 2026-12-03 slice 6 (the shown-filters chooser reads "More filters (n)" while some are hidden; a filter with a value
  stays on): done on `feat/more-filters`. Left: the "last used vs default" check (only the default applies today), demo
  page for the long and short filter sets, per-zone visual tests, report-bot adoption, views management.

- 2026-12-03 slice 7 (the `list-toolbar-parts` demo gets a checkbox that swaps in a long filter set, four hidden, so
  the chooser reads "More filters (4)"; one toolbar only, a second repeats the "Find" landmark and fails axe): done on `feat/saved-views-demo`. Left: per-zone
  visual tests (the page shot clips at 800x560, so a zone needs its own clipped shot), report-bot adoption, views
  management.

- 2026-12-03 slice 8 (`e2e/list-toolbar-zones.spec.ts`: one clipped shot per toolbar zone, find / views / order, light
  and dark, 1280 px): done on `feat/toolbar-zone-shots`. Left: the "last used vs default" check (only the default
  applies today), report-bot adoption, views management.

## Slice: views management (added R-2612031451-84f9)

A "Manage views" dialog from the Views zone: rename, reorder, set default, duplicate, delete (with undo toast), and a
scope per view: *private* (today), *shared with the team* (read-only for others, a copy to edit), later *by role*.
**What a "team" is (maintainer asked, R-2612031547-c62c): the app decides, the shared UI only asks.** The shared
component takes a list of share targets from the app (`shareTargets: {id, label, kind}[]`) and never hardcodes
"team". In JAS Bot the targets come from its access model (`docs/design/roles-and-scopes.md`): a user group or a role
(`kind: group | role`), and a scope node (grouping, corps, unit) as a later kind. Configurable: which kinds an app
offers (a setting, default group and role), who may share (a permission, default every user for their own views, and
a view shared to a group is visible only to members; a viewer sees it filtered by their own data scope, so a share
never widens access). Sharing and default stay separate: a shared view is a read-only copy for others; each user keeps
their own default.
Needs a server contract change (`SavedViewsStore`: `scope`, owner, `defaultViewId` per user and list) and a
report-bot migration; ask the maintainer one question on sharing scope with the default "private plus team-shared,
edit by the owner only".
