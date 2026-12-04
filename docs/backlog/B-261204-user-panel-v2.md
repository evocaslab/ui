---
id: B-261204-user-panel-v2
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 6
size: m
outcome: the user panel shows identity, access summary, preferences and Help in the specified order
---

# Shell v2 slice 5: user panel v2

Slice 5 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).

## Done when

- Section order follows the note's question 4: identity, access summary (group chips, "N permissions" expander),
  account links, preferences, Help (shortcuts, About, Report a problem), update prompt, Sign out.
- `userPlacement="menu"` puts the block in the menu foot on desktop only; the default stays the bar.

## Tests

Section order; access disclosure; Help rows emit; placement per band; full width on a phone; Esc returns focus.
