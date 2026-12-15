---
component: UiListPager
status: stable
since: "0.56.0"
why: >-
  A paged list needs the row count, numbered pages and a rows-per-page choice in one control that does not depend on the
  list engine, and a list over a cursor API needs a Load more button in the same control.
requirements:
  - id: R1
    text: It shows the row count and the page of pages, and previous and next move through v-model:page
    test: tests/loadPager.test.ts
  - id: R2
    text: Numbered pages keep the first, the last and a window with gaps, and mark the current one with aria-current
    test: tests/loadPager.test.ts
  - id: R3
    text: The size select changes v-model:size, can be replaced by the size slot, and is hidden when one page is enough
    test: tests/loadPager.test.ts
  - id: R4
    text: Disabled turns every button off
    test: tests/loadPager.test.ts
  - id: R5
    text: The count, the page buttons and the size select keep a clear gap from each other
    test: e2e/pager-gap.spec.ts
  - id: R6
    text: In load more mode a cursor list grows with the button until hasMore is false, with a polite count of rows shown
    test: tests/loadPager.test.ts
  - id: R7
    text: While loading the button keeps focus and ignores presses; when the focused button goes, focus moves to the count
    test: tests/loadPager.test.ts
a11y:
  pattern: >-
    A named nav of buttons with aria-current on the current page and a polite page announcement; in load more mode a
    polite count and a button that is aria-disabled while loading
  keyboard: Tab moves between the buttons and the size select; Enter or Space presses a button
consumers: ["a consumer app"]
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/TR/wai-aria-1.2/#aria-current
---

Use it under rows the page pages itself. Do not use it under a `useList` list, where UiListPaging binds it to the query
and the remembered size.

Use mode "more" when the API pages by cursor, so there are no page numbers and no total. Do not use it when the total is
known and people jump between pages.
