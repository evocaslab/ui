---
id: B-261129-pinned-links-bar
status: todo
requested: 2026-11-29
request: R-2611271219-ef21
area: components
size: m
priority: 11
depends_on: [B-261129-pins-store-and-toggle]
outcome: users manage their pins in the top bar (open, rename, reorder, unpin), and pins that can no longer open are hidden or offered for removal, never dropped silently
---

# `UiPinnedLinks`: the pins bar with management and pruning

Build step 3 of [docs/design/pins-and-saved-views.md](../design/pins-and-saved-views.md) (questions 1 and 3).

## Done when

- A bar of link chips (`href` from the app's `resolve(location)`), each with a menu: rename, move earlier / later
  (focus follows the moved chip), unpin.
- `isAccessible(location) => "ok" | "gone" | "forbidden"` (sync or async): a `forbidden` pin is hidden, a `gone` pin is
  shown greyed with "remove", and one notice offers "Remove them"; the store is not written until the user acts.
- Texts through the list-text pattern (en, ru, uk).

## Test list

- chips render in order; rename, move and unpin call the store; focus after a move.
- a forbidden pin is hidden, a gone pin is greyed, the notice removes only the gone ones.
- keyboard reach of the menu; axe; forced-colours rule for the current pin.
