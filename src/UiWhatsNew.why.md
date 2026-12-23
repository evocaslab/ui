---
component: UiWhatsNew
status: stable
since: "0.56.0"
why: >-
  People who come back after an update should see what changed since their last visit, once, taken from the app's
  changelog.
requirements:
  - id: R1
    text: It lists the released versions after the last seen one, up to the current one
    test: tests/shell.test.ts
  - id: R2
    text: Dismissing it remembers the current version, emits seen and removes the section
    test: tests/shell.test.ts
  - id: R3
    text: A browser that has never seen the app gets no entries, and a failing storage never throws
    test: tests/shell.test.ts
a11y:
  pattern: A labelled section with headings per version and group, lists and a native button
  keyboard: Tab reaches the dismiss button, Enter or Space presses it
consumers:
  - demo/examples/VersionExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/
---

Use it on the first screen of an app that ships its changelog, parsed with parseChangelog. Do not use it to show the full
history (the About dialog does that) or to announce that a reload is needed (UiUpdatePrompt).
