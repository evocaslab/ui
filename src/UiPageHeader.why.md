---
component: UiPageHeader
status: stable
since: "0.56.0"
why: >-
  Every page needs the same top (breadcrumbs, one `h1`, actions, per-route help) whatever router the app uses, and the
  page templates are built on it.
requirements:
  - id: R1
    text: Renders one h1 and the breadcrumbs as an ordered list in a labelled nav, the last one marked as the current page.
    test: tests/pages.test.ts
  - id: R2
    text: A plain click on a crumb emits navigate and a modified click is left to the browser.
    test: tests/pages.test.ts
  - id: R3
    text: The link slot swaps in the router's own link for each crumb that leads somewhere.
    test: tests/pages.test.ts
  - id: R4
    text: The help button toggles its panel and states it with aria-expanded and aria-controls.
    test: tests/pages.test.ts
  - id: R5
    text: With a helpKey a closed help panel stays closed on the next visit.
    test: tests/pages.test.ts
  - id: R6
    text: The icon slot sits before the title and is hidden from assistive technology.
    test: tests/pages.test.ts
a11y:
  pattern: Breadcrumb navigation, one level 1 heading and a disclosure button for help
  keyboard: Tab reaches the crumb links and buttons; Enter follows a link; Enter or Space toggles help
consumers:
  - UiPageDashboard
  - UiPageDetail
  - UiPageForm
  - UiPageList
  - UiPageSettings
  - demo/examples/PageHeaderExample.vue
static_twin: none
alternatives_rejected:
  - { option: depending on a router for the crumb links, reason: "the library is router-agnostic, so a plain link emits an event and a slot takes the app's link" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it at the top of a page that does not fit one of the page templates; the templates already include it. Do not put a
second `h1` on the same page.
