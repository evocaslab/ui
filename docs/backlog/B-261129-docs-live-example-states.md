---
id: B-261129-docs-live-example-states
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: docs
priority: 1
size: m
---

# Docs site: live examples for every component state

Every `Ui*` export already has one live example. Many have states that no example shows (busy, error, disabled,
empty, long text). Add the missing state examples and a check that keeps the coverage.

## Done when

- `demo/registry.ts` lists the states each component supports; `tests/demo.test.ts` fails when a listed state has no
  example in `demo/examples/`.
- Examples added for the states missing today; `just demo-docs` regenerated `docs/examples.md`.
- Each new example passes axe, the worst-case and phone-width specs; visual baselines regenerated.
- `just q-check` passes.

## Progress

- 2026-12-06: mechanism landed (`states` in the registry, `data-demo-state` marker, test). Pages covered: banner,
  busy-scroll-dialog, list-dashboard. Left: list the states of the other pages (form fields disabled/error, file
  input, confirm busy, error snack, etc.) and add the missing examples, with baselines.
- 2026-12-06 (later): form fields page covered (error, disabled). Left: file input, confirm busy, error snack, others.
- 2026-12-06 (third slice): file input (disabled, busy), confirm (destructive, busy and error) and error snack covered,
  baselines regenerated. Left: the other pages (dialogs, toasts, tabs, select, quantity field and the rest).
- 2026-12-06 (fourth slice): About panel states on the form-dialogs page (page differs from the server, no changelog,
  long changelog), baselines regenerated. Left: the same pages as before, minus form-dialogs.
- 2026-12-06 (fifth slice, R-2612061419-5f18): select field (error, disabled) and quantity field (invalid, by eye,
  disabled) listed and marked; markers only, no visual change. Left: dialogs, toasts, tabs and the rest.
- 2026-12-06 (sixth slice, R-2612061419-5f18): toasts page (success, error, undo action) listed and marked; markers
  only. Left: dialogs, tabs and the rest.
