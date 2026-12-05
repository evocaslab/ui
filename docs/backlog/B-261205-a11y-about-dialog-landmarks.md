---
id: B-261205-a11y-about-dialog-landmarks
status: todo
requested: 2026-12-05
request: R-2611291651-18d4
area: quality
priority: 2
size: s
---

# About dialog: the page behind it still counts as landmarks for axe

Found by `e2e/a11y-audit.spec.ts` (B-261129-a11y-audit-all-components). With the About dialog open on `form-dialogs`,
axe reports `landmark-no-duplicate-banner` (the page's top bar) and `landmark-unique` (the page's "Versions" section
and the dialog's own, same label). The page behind a modal is not `inert`/`aria-hidden`, so a screen reader can also
reach it while the dialog is open.

## Done when

- With any modal dialog open, the content behind it is `inert` (or `aria-hidden`), or a test shows why it is not needed.
- `e2e/a11y-audit.spec.ts` drops the two landmark rules from its axe options and still passes on `form-dialogs`.

## Progress
