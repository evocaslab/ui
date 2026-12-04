---
id: B-261129-a11y-audit-all-components
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: quality
priority: 4
size: m
---

# A11y audit of every component: axe in every state plus a keyboard walk

Vitest runs axe on a mounted fragment (no contrast in jsdom) and `e2e/axe.spec.ts` runs axe over the demo pages in
their first state only. The registry has `keyboard` and `a11y` notes per page, but nothing checks the real keyboard
behaviour against them.

## Done when

- A Playwright spec opens every demo page, runs axe (all rules, contrast included) in light, dark and each listed
  state (open dialog, open menu, error, busy).
- A keyboard walk per page: Tab order reaches every control, focus is visible, Escape closes overlays and returns
  focus, and each key in the registry's `keyboard` note does what it says.
- `docs/a11y-audit.md` lists every component with its result (pass, or the finding and its backlog item).
- Each finding is fixed in the component or filed as its own item; `just q-check` passes.

## Progress
