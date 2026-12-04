---
id: B-261204-nav-roving-focus-and-skip-links
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 6
size: m
outcome: the menu is one Tab stop with arrow keys, with skip links and listed, switchable shortcuts
---

# Shell v2 slice 4: roving focus and skip links

Slice 4 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).
Best after slices 1 to 3 (they change the menu markup).

## Done when

- The menu is one Tab stop with the key map of the note's question 6 (Right/Left open and close groups, type-ahead).
- "Skip to menu" is added next to "Skip to content"; the `aside` wrapper becomes a `div`.
- Single-key shortcuts can be switched off (WCAG 2.1.4) and show as `kbd` hints with `aria-keyshortcuts`.

## Tests

Each key; Tab in and out; type-ahead; skip links reach their targets; shortcuts silent in a field.
