---
component: UiPageList
status: stable
since: "0.56.0"
why: >-
  A list page needs the same header, toolbar, rows, paging, refresh and loading, empty, no-results and error states
  each time, so one component renders them from a `useList` list, while the data stays in the app.
requirements:
  - id: R1
    text: Shows the content only when the status is ready.
    test: tests/pages.test.ts
  - id: R2
    text: Loading is a busy status with a skeleton and no content.
    test: tests/pages.test.ts
  - id: R3
    text: Empty names the entity, and error shows the given text with a Try again button that emits retry.
    test: tests/pages.test.ts
  - id: R4
    text: A slot named after a state replaces that state's default.
    test: tests/pages.test.ts
  - id: R5
    text: The toolbar stays when the list is empty, so filters can be changed, and is hidden while loading.
    test: tests/pages.test.ts
  - id: R6
    text: Given a list it renders title, toolbar, rows, paging, refresh and the loading, empty, no-results and error states by itself.
    test: tests/pageList.test.ts
  - id: R7
    text: Every part can be replaced by a slot.
    test: tests/pageList.test.ts
  - id: R8
    text: With pins, a saved view can be pinned, and with pin the heading has the page's pin button.
    test: tests/pinnedPages.test.ts
a11y:
  pattern: Page heading with a status region while loading and an alert on error
  keyboard: Native controls in reading order; Enter or Space presses Try again
consumers:
  - demo/examples/PageListExample.vue
  - demo/examples/PageTemplatesExample.vue
static_twin: none
alternatives_rejected:
  - { option: the template fetching or filtering the data, reason: "the data and its query stay in the app; the template only draws what useList reports" }
  - { option: a second list page component, reason: "one name to learn: the same component with or without list" }
sources: []
---

Use it for a page whose main content is a list or table: pass `list`. Do not use it for one record (that is
`UiPageDetail`) or a grid of widgets (`UiPageDashboard`).

Before `list`, no app used it. It gave only a header and page-wide states from one `status`, so a page still had to wire
the toolbar, rows, pager and refresh, map the query's loading and error to a status and draw "no results" itself; list
pages therefore composed `UiListToolbar`, `UiListView` or `UiListState` directly, or built their own rows. Without
`list` it still works as that layout, for a page with its own rows.
