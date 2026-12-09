---
id: B-261205-a11y-registry-keys-walk
status: todo
requested: 2026-12-05
request: R-2611291651-18d4
area: quality
priority: 1
size: m
---

# A11y audit: check each key named in a registry `keyboard` note

`e2e/a11y-audit.spec.ts` proves Tab order, visible focus and Escape with focus return on every demo page, but not that
each key a page's `keyboard` note lists (arrows, Home/End, Enter, Space) does what it says. The notes are prose.

## Done when

- Each page's `keyboard` note lines that name a key have a matching assertion in a Playwright spec (a table in the spec
  keyed by slug and line), or the line is marked as covered by a named Vitest test.
- `docs/a11y-audit.md` drops the "not automated yet" limit.

## Progress

- 2026-12-06: first slice landed: `e2e/a11yKeys.ts` (table of covered lines, id `slug:index`), `e2e/a11y-keys.spec.ts`
  (collapsible, tabs, quantity-field, banner) and the guard `tests/a11yKeysTable.test.ts` with a ratchet
  `UNCOVERED_LINES` (110 key-naming lines still without an assertion). Next slices: add the covered line to `COVERED`
  and lower the ratchet; a line a Vitest file already asserts is marked `{ vitest: "tests/<file>" }` after reading
  that test. Biggest groups: list-* pages, dialogs (confirm, form-dialogs, unsaved-guard), menus (theme, locale,
  user-menu, context-actions), pins. When the ratchet reaches 0, drop the "Partly" wording in `docs/a11y-audit.md`.
