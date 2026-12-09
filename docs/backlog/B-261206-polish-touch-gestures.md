---
id: B-261206-polish-touch-gestures
status: todo
requested: 2026-11-30
area: product
priority: 3
size: m
---

# Touch gestures for list rows and the drawer, with keyboard equivalents

Part of HQ `B-261130-shared-ui-polish-and-adopt`. Asked: Keyboard use everywhere; consider touch gestures (swipe on list rows, the drawer) with keyboard equivalents.

State on 2026-12-06 (a read of the changelog, git log and source; nothing was run): Roving focus, skip links and long-press menus have landed. No swipe handling in `src/` or `demo/`. The keyboard walk is `B-261205-a11y-registry-keys-walk`.
Reproduce in the demo first; the original screenshots are not in this repo.

## Done when

- A short decision says which gestures to add or why none; each added gesture has a keyboard equivalent and a test for both.
