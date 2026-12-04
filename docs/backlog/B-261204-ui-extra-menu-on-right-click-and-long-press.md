---
id: B-261204-ui-extra-menu-on-right-click-and-long-press
status: todo
requested: 2026-12-04
area: web
size: m
priority: 12
requests: [R-2612041110-3c1e]
---

# UI kit: extra actions menu on right mouse button and long press, and a counter-only cluster badge

The maintainer (R-2612041110-3c1e) wants an extra menu on right mouse button or hold where it saves space, and a
counter instead of a sentence on a map cluster badge, in the apps that use this kit. The shared part belongs in the
kit; each app adopts it in its own item.

## Done when

- A `ContextActions` behaviour (composable or directive plus a menu component) opens a menu on right mouse button,
  long press (about 500 ms on touch, cancelled by movement) and the context-menu key or Shift+F10; it is never the only
  path to an action: a visible "more" button or an existing control reaches the same menu.
- It follows the kit's menu rules (focus trap, Escape closes, arrow keys move, role=menu, labels) and the
  keyboard-shortcuts practice; the browser menu is suppressed only on elements that opt in.
- A `ClusterBadge` takes a count and shows the number (99+ capped); the tooltip and aria-label carry the sentence with
  correct plural forms through the kit's i18n helper; contrast checked on dark and light maps; touch target at least
  44 px.
- A catalog page shows both with their states (hover, focus, long press, disabled); vitest and Playwright specs cover
  them; each consuming app adopts them in its own item.
- The kit docs list the places where the menu fits (table rows, cards, map points, tags); each adoption is a small item
  in the repo that uses it.

Not in scope: adopting it in every app at once.
