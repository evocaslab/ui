# claude/manage-views

Backlog item B-261203-saved-views-panel-v2 (in HQ): views management.

## What changed

- "Manage views" dialog (`UiManageViewsDialog`): rename, reorder, duplicate, set default, remove with Undo, and a
  scope per view (only me, or a target the app supplies; only the owner edits).
- `SavedViews`, `Pins` and `ListText` gained members: an app that implements them itself has to add those.
- Removing the default view now makes the first own view in the user's order the default.

## Tests

Unit tests for the composable and the dialog, a Playwright spec (`e2e/manage-views.spec.ts`), new list-view baselines.

## Skipped

Adoption in the apps.
