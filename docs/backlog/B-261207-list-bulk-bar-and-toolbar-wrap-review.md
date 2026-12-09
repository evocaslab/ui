---
id: B-261207-list-bulk-bar-and-toolbar-wrap-review
status: todo
requested: 2026-12-07
area: product
priority: 2
size: s
---

# Lists: review the bulk-action bar, and decide whether the toolbar groups should wrap one per line

Left over from `B-261206-polish-list-selection-and-view-button`, which fixed the stretched "View" button and found
the selected-row tint and the header checkbox's indeterminate state fine in light and dark (checked on
`/#/list-group-edit` with two rows selected).

## Not reviewed yet

- The bulk-action bar with rows selected: look, spacing and contrast in light, dark and forced colours.
- On `/#/list-group-edit` at 1100 px the toolbar groups (Find, Views, Layout, Layout options) wrap one per line. The
  demo card is narrower than the viewport, so this may be only the demo. Check in a full-width list page; if the
  groups should share a row, change the wrap rule.

## Done when

- The bulk bar is reviewed in light, dark and forced colours; each finding is fixed or filed.
- The wrap is either kept (one line in the item saying why) or changed, with a Playwright box check at 1100 px.
