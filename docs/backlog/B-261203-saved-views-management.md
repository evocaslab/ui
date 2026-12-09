---
id: B-261203-saved-views-management
status: design
requested: 2026-12-03
request: R-2612031451-84f9
area: components
priority: 10
size: l
outcome: a user can rename, reorder, duplicate, delete and share saved views from a "Manage views" dialog, with the app deciding who a view can be shared with
---

# Saved views: management dialog and sharing

Split from `B-261203-saved-views-panel-v2` (R-2612031451-84f9, R-2612031547-c62c), whose grouping, default rules,
hidden filters, filter modes and changed badge have landed. The default rule needs no "last used" check: the toolbar
keeps no last-used view, so opening a list without query keys applies the default (`tests/listDefaultView.test.ts`).

## Done when

- A "Manage views" dialog from the Views zone: rename, reorder, set default, duplicate, delete (undo toast).
- A scope per view: *private* (today) or *shared with a target* (read-only for others, a copy to edit); later by role.
- The app decides what a "team" is: the shared component takes `shareTargets: {id, label, kind}[]` and never hardcodes
  one. Which kinds an app offers and who may share are app settings. A shared view is read-only for others, and a
  viewer sees it through their own data scope, so a share never widens access. Each user keeps their own default.
- `SavedViewsStore` gains `scope`, owner and a per-user, per-list default; tests and a demo page.

## Blocked on

- One `maintainer-question` on sharing scope, default "private plus team-shared, edit by the owner only".
- A server contract change and migration in the consuming app that stores saved views, then that app's own adoption item.
