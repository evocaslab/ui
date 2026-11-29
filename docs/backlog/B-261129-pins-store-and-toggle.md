---
id: B-261129-pins-store-and-toggle
status: todo
requested: 2026-11-29
request: R-2611271219-ef21
area: components
size: m
priority: 12
depends_on: [B-261129-location-codec]
outcome: apps pin a page with one composable and one button, saved through their own store
---

# Pins: `usePins`, `PinsStore` and `UiPinToggle`

Build step 2 of [docs/design/pins-and-saved-views.md](../design/pins-and-saved-views.md) (questions 1 and 4).

## Done when

- `PinsStore { read, write }` (may be async) and `Pin { location, label? }` are exported, with `browserPinsStore` on
  localStorage.
- `usePins(store, { max })` gives `pins`, `isPinned`, `toggle`, `rename`, `move`, `remove`, `canPinMore`, `ready` and
  `error`; a write is optimistic and a failed write puts the old list back and sets `error`.
- `UiPinToggle`: `aria-pressed`, a name naming the action and the page, a disabled "full" state with its reason in a
  tooltip on a wrapper, busy while the store writes; it emits `toggle` only.

## Test list

- toggle adds at the end and removes; `max` stops a new pin; a failed write restores the list.
- the toggle's pressed, full and busy states; keyboard (Enter, Space); axe.
