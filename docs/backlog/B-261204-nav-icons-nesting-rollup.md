---
id: B-261204-nav-icons-nesting-rollup
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 8
size: m
outcome: nav groups and items take icons, one level of children, and counters that roll up when collapsed
---

# Shell v2 slice 3: icons, nesting and badge roll-up

Slice 3 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).

## Done when

- Groups and items take icons; items take one level of children (links with expandable groups, not an ARIA menu).
- Badges have a kind (count or dot); a closed parent and every group in the rail show the rolled-up sum, capped at
  99+; `rollUp: false` opts out; the full count is in the accessible name, no live region.

## Tests

`rollUpBadges` cases; names with counts; opt-out; permissions hide a child and its count; axe; forced colours.
