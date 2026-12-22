---
component: UiListState
status: stable
since: "0.56.0"
why: >-
  A list without rows can be loading, empty, filtered to nothing or broken, and each case has to name its cause and offer
  the next action.
requirements:
  - id: R1
    text: Loading shows a skeleton of the view inside a busy status with a loading text
    test: tests/skeleton.test.ts
  - id: R2
    text: No results names the active filters and offers to clear them
    test: tests/listViews.test.ts
  - id: R3
    text: Empty offers the add action when addLabel is set, and not when filters emptied the list
    test: tests/listShareResetStates.test.ts
  - id: R4
    text: Error is an alert with a retry
    test: tests/listViews.test.ts
  - id: R5
    text: Only a cause meant for the person is shown; a technical error gets the generic text and goes to the console
    test: tests/listShareResetStates.test.ts
a11y:
  pattern: A status region, or an alert for the error state
  keyboard: Tab reaches the action button; Enter or Space presses it
consumers:
  - UiListSkeleton
  - UiListView
  - UiListWidget
static_twin: none
alternatives_rejected:
  - { option: showing the message of any error, reason: "a raw Failed to fetch would reach the screen" }
sources:
  - https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html
---

Use it where rows of a list would be and there are none to show; UiListView and UiListWidget already do. Do not use it
for the failure of a single action on rows that are still on screen.
