---
component: UiPageHelp
status: stable
since: "0.69.0"
why: >-
  Every page needs its own short help, found in the same place and by the same key; one definition per page feeds a
  top-bar button and F1, so there is no second place to keep in step.
requirements:
  - id: R1
    text: Shows a help button only when the page has a help definition, and the button opens a dialog with the page's title, intro and sections.
    test: tests/pageHelp.test.ts
  - id: R2
    text: F1 opens the dialog, is listed in the shortcuts help, and does nothing on a page without help.
    test: tests/pageHelp.test.ts
  - id: R3
    text: Esc closes the dialog and the dialog passes axe.
    test: tests/pageHelp.test.ts
a11y:
  pattern: WAI-ARIA APG modal dialog opened by a button with aria-keyshortcuts
  keyboard: F1 or Enter on the button opens it, Tab reaches Close, Escape closes
consumers:
  - demo/examples/PageHelpExample.vue
static_twin: none
alternatives_rejected:
  - { option: a help route per page, reason: it leaves the page and loses the user's place }
  - { option: a help list kept apart from the pages, reason: it goes stale when a page changes }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

Define the help next to the page (or in its route meta) and pass the current one as `help`. Keep it to a few short
points; a longer guide belongs in a help page that the dialog's text links to.
