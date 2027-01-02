---
component: UiListDetail
status: experimental
since: "0.90.0"
why: >-
  A list and its detail view need one address per item that behaves as two pages on a phone and two panes on a wide
  screen, with one Back returning to the list and one h1 on screen.
requirements:
  - id: R1
    text: Opening items from the list pushes the first and replaces the next, so one Back returns to the list
    test: tests/listDetail.test.ts
  - id: R2
    text: Closing emits back true when opened from the list and false after a direct link, and Escape closes the pane
    test: tests/listDetail.test.ts
  - id: R3
    text: A direct link and a resize keep the item open, and the page keeps one h1 when side by side
    test: e2e/full-pages.spec.ts
  - id: R4
    text: Opening moves focus to the detail heading and closing returns focus to the opener
    test: tests/listDetail.test.ts
a11y:
  pattern: Labelled region landmark for the detail pane inside UiSplit, with heading level 2 when side by side and 1 when alone
  keyboard: Escape inside the detail pane closes it and returns focus to the opener; the split separator stays keyboard-operable
consumers:
  - demo/examples/ListDetailExample.vue
  - demo/full/ListDetail.vue
static_twin: none
alternatives_rejected:
  - { option: Pushing every item click, reason: "five items opened in a row would take five Back presses to reach the list" }
  - { option: Navigating on resize, reason: "turning a phone or resizing a window must never change the open item or history" }
  - { option: Always rendering h1 in the detail pane, reason: "two visible h1 headings violate heading structure when side by side" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/
---

Use it when each item in a list has its own route (such as `/jobs/:id`) and should show in a side pane when there is
room, or as its own view on a phone.

The component never imports a router: it emits `open(id, { replace })` and `close({ back })`, and the page connects
those events to its router while keeping the list mounted and its query string in the address.
