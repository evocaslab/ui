# Agent-ready kit: the manifest trial (2026-12-15)

Item `B-261212-agent-ready-kit`, step 3. Two Sonnet agents built the same "Account settings" screen (profile form with
name, email, birth date and avatar; three notification toggles; a sortable activity table; a confirmed delete; an error
banner). One read `docs/components.json`, `skills/ui/SKILL.md` and `DESIGN.md`; the other only `src/` and the README.

## Result

- Both picked the same eight components: `UiPageSettings`, `UiSettingsCard`, `UiTextField`, `UiDateField`,
  `UiFileInput`, `UiDataTable`, `UiBanner`, `UiConfirmDialog`.
- Both wrote the same custom markup: three native checkboxes (no switch or checkbox component exists) and one native
  `<button>` (no button component exists). So no custom markup stands where a component exists.
- The screen built with the manifest, mounted with Vuetify and run through axe with the repo's `axeOptions`, has no
  violations (checked once with a temporary test, not kept).
- With a 77-component `src/` that is cheap to list and read, the manifest did not change the choice of components. Its
  value is cost and certainty for a consumer who has only the package, not `src/`.

## Gaps the with-manifest agent hit

- Type shapes are named but not given: `DataTableColumn`, `PageSection`, the `UiFileInput` `add` payload, the
  `PageDetailStatus` values behind `UiPageSettings.status`. The agent guessed them.
- No hint on `UiConfirmDialog` versus `useConfirm`, or on `UiPageSettings` `dirty` bar versus a `UiSettingsCard`
  own mode.

These are follow-ups to the manifest generator (`demo/catalog.ts`), tracked in HQ's backlog. An MCP server stays out
of scope: the manifest and skill were enough to pick the right components.
