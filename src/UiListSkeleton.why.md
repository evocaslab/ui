---
component: UiListSkeleton
status: stable
since: "0.56.0"
why: >-
  A loading list needs a placeholder with the shape of the view that is coming, so the page does not jump when the rows
  arrive.
requirements:
  - id: R1
    text: It draws table rows, board lanes or cards according to the view
    test: tests/skeleton.test.ts
  - id: R2
    text: It is hidden from assistive technology
    test: tests/skeleton.test.ts
  - id: R3
    text: Its motion stops under prefers-reduced-motion
    test: tests/skeleton.test.ts
a11y:
  pattern: Decorative, aria-hidden; the loading announcement comes from UiListState
  keyboard: None, nothing in it is focusable
consumers:
  - UiListState
static_twin: none
alternatives_rejected: []
sources: []
---

Use it as the placeholder for list content that is on its way. Do not use it alone to say that something is loading,
because it announces nothing; UiListState wraps it with the status text.
