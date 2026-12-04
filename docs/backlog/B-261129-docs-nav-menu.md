---
id: B-261129-docs-nav-menu
status: todo
requested: 2026-11-29
request: R-2611291651-18d4
area: docs
priority: 2
size: m
---

# Docs site: grouped navigation menu with previous / next

The demo drawer (`demo/src/App.vue`) is one flat list of about 73 pages with a search. Group it by kind (inputs,
dialogs, feedback, layout, app shell, composables) from a `group` field in `demo/registry.ts`, and add
previous / next links at the bottom of each page.

## Done when

- Every registry entry has a `group`; a test fails when one is missing.
- The drawer shows collapsible groups (`UiCollapsible` or the shell's nav), the current page's group open; search
  still filters across groups.
- Each page ends with previous / next links in registry order, keyboard reachable.
- Keyboard walk and axe pass (`e2e/axe.spec.ts`), phone width passes; `just q-check` passes.

## Progress
