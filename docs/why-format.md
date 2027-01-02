# Component rationale records (`.why.md`)

Every component exported by `src/index.ts`, `src/layouts/index.ts` and `src/map/index.ts` has a rationale record at
`src/<Component>.why.md`. It is validated by `docs/why.schema.json` and `tests/whyRecords.test.ts`, and rendered in
`docs/components.md` and on the docs site by `demo/why.ts`.

## New form

A record exists to preserve a **decision that could be wrong**, not to repeat the component's doc comment. A record is
in the new form when it includes all of the existing required fields plus:

- **`why`**: the decision and the problem it solves (not a description of props).
- **`alternatives_rejected`**: at least one real alternative and why it was not chosen.
- **`evidence`**: at least one fact supporting the decision — a test file, a standard, an ADR (`docs/decisions/`), or
  a concrete constraint in the code.
- **`reopen_when`**: the condition that would make us reconsider or replace the component or decision.

The body below the front matter stays short: **paragraphs only** (no headings, lists, blockquotes, tables or code
fences) explaining when to use the component and when not to.

## Checking against the code

Before rewriting a record, check its claims against the component `.vue` file, its helper/CSS files and its tests:

- `a11y.pattern` and `a11y.keyboard` must match the actual handlers and roles in the template (including Escape, arrows,
  focus restoration, and any differences between variants).
- Every `requirements[].test` must exist and actually cover what the requirement claims.
- Every citation (WCAG criterion, APG pattern, ADR) must match what the code implements.
- Every `consumer` must exist and use the component.

## Ratchet

Existing records remain valid while they are rewritten. `tests/whyRecords.ts` exports `isOldForm(record)`, which
returns `true` when `alternatives_rejected`, `evidence` or `reopen_when` is missing or empty. `tests/whyRecords.test.ts`
caps the number of old-form records with `OLD_FORM_LIMIT`; lower it whenever you rewrite records so the count may only
fall.

## Example (`src/UiColumnsMenu.why.md`)

```yaml
---
component: UiColumnsMenu
status: stable
since: "0.56.0"
why: >-
  A page-managed table still needs column visibility and order controls without forcing drag gestures or adopting
  `useList`.
requirements:
  - id: R1
    text: A checkbox per column shows or hides it, a locked column stays on, and a reset button emits reset
    test: tests/listHelpers.test.ts
  - id: R2
    text: Up and down buttons move a shown column, v-model holds the keys in display order and focus follows the column
    test: tests/listHelpers.test.ts
  - id: R3
    text: Showing or hiding a column keeps the order the person chose, with a hidden one listed after its neighbour
    test: tests/listHelpers.test.ts
  - id: R4
    text: Escape closes an open menu and returns focus to its summary button before outer menus handle Escape
    test: tests/listHelpers.test.ts
a11y:
  pattern: Native details disclosure holding checkboxes and named move buttons
  keyboard: Enter or Space opens or closes the summary; Tab moves through checkboxes and buttons; Escape closes the panel and returns focus to the summary
consumers:
  - UiListToolbar
static_twin: none
alternatives_rejected:
  - { option: drag and drop column headers only, reason: "requires a pointer and has no simple keyboard path inside a compact menu" }
  - { option: require useList for every table, reason: "pages with their own in-memory rows should not adopt the URL/filter engine just to hide or reorder columns" }
evidence:
  - "`src/UiColumnsMenu.vue` binds `@keydown.esc=\"closeOnEscape\"` from `src/lists/panelAlign.ts`, calling `preventDefault()` so an enclosing menu keeps its own Escape"
  - "`tests/listHelpers.test.ts` proves checkboxes, locked columns, move buttons, focus retention, hidden-neighbour ordering and Escape closing"
reopen_when: a consumer needs nested menus, drag-to-reorder headers or keyboard shortcuts inside a `role="menu"` widget instead of a native `<details>` disclosure
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for a table the page manages itself, and render the columns in the order `v-model` gives. Do not use it for a list
built on `useList`, because `UiListToolbar` already has a column chooser.
```
