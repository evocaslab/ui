---
component: RouteAnnouncer
status: stable
since: "0.56.0"
why: >-
  Screen readers read the page title on a full load but not on a client-side route change, so in a single-page app a
  navigation is silent for their users unless something announces it.
requirements:
  - id: R1
    text: Is a polite, atomic live region without accessibility violations.
    test: tests/routeAnnouncer.test.ts
  - id: R2
    text: Leaves the first load to the browser and announces the new title after a path change, once the title is loaded.
    test: tests/routeAnnouncer.test.ts
  - id: R3
    text: Does not repeat the title when it changes without a navigation.
    test: tests/routeAnnouncer.test.ts
  - id: R4
    text: Says the title again for a second navigation to a page with the same title.
    test: tests/gaps.test.ts
a11y:
  pattern: WAI-ARIA status live region
  keyboard: none, it is not focusable
consumers:
  - UiAppShell
  - demo/examples/RouteAnnouncerExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - docs/user-stories.md
---

Mount it once in a single-page app and pass it the current path and page title; it does not depend on a router. Do not
use it for status messages or toasts, and a server-rendered site with full page loads does not need it.
