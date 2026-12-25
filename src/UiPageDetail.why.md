---
component: UiPageDetail
status: stable
since: "0.56.0"
why: >-
  A page about one record needs the shared header and states plus one more case, a record that does not exist or was
  deleted, without each app writing it again.
requirements:
  - id: R1
    text: Shows the content only when the status is ready.
    test: tests/pages.test.ts
  - id: R2
    text: Loading is a busy status; error shows its text with a Try again button that emits retry.
    test: tests/pages.test.ts
  - id: R3
    text: The gone status says the named record was not found, and the gone slot replaces that.
    test: tests/pages.test.ts
  - id: R4
    text: The aside slot puts a second column beside the record, and there is no aside without it.
    test: tests/pages.test.ts
a11y:
  pattern: Page heading with a complementary aside and status and alert regions for the states
  keyboard: Native controls in reading order
consumers:
  - demo/examples/PageDetailExample.vue
  - demo/examples/PageTemplatesExample.vue
static_twin: none
alternatives_rejected:
  - { option: the template loading the record, reason: "templates are layout and states only; the app passes a status" }
sources: []
---

Use it to show one record, with related facts in the aside (below the record on a phone). Do not use it to edit the
record: `UiPageForm` has the form and the action bar.
