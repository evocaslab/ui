---
component: UiDragHandle
status: stable
since: "0.74.0"
why: >-
  A draggable row needs a keyboard reorder path on the grip itself so reordering works without a pointer, while keeping
  a single 44 px grip control per row.
requirements:
  - id: R1
    text: Up, Down, Home and End emit move; other keys and modified keys are left alone
    test: tests/actionButtons.test.ts
  - id: R2
    text: A disabled handle does nothing, and the handle keeps the focus after a move
    test: tests/actionButtons.test.ts
  - id: R3
    text: useReorder moves a dragged row on drop, and moveItem and moveTarget keep indexes inside the list
    test: tests/actionButtons.test.ts
a11y:
  pattern: A native button named for its row, with a key hint as its description and aria-keyshortcuts listing ArrowUp, ArrowDown, Home and End
  keyboard: Up and Down move the row one place, Home and End to the ends; focus returns to the handle after the list redraws
consumers: [demo/examples/ActionButtonsExample.vue]
static_twin: none
alternatives_rejected:
  - { option: drag and drop only, reason: "keyboard-only and switch users cannot reorder rows without key bindings (WCAG 2.1.1)" }
  - { option: a non-button drag icon with tabindex, reason: "loses native button semantics, disabled handling and screen-reader expectations" }
evidence:
  - "`src/UiDragHandle.vue` renders a native `<button>` with `MOVES` mapping ArrowUp/ArrowDown/Home/End to `move` events and restores focus via `nextTick` if still connected"
  - "`src/actions.css` sets `.ui-action` to `min-height: 44px; min-width: 44px` and keeps the grip filled with `currentColor`"
  - "`tests/actionButtons.test.ts` proves key emission, disabled no-op, focus retention, `moveItem`, `moveTarget` and `useReorder`"
reopen_when: a consumer must satisfy WCAG 2.5.7 (single-pointer non-dragging alternative) on the row itself, in which case pair the handle with clickable move-up/move-down buttons like `UiColumnsMenu`
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html
  - https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
---

Use it in a list of rows the user orders; the app changes its list with `moveItem` and announces the result. This grip
provides dragging plus a keyboard alternative, not a single-pointer click alternative: screens that need one should also
offer move buttons.
