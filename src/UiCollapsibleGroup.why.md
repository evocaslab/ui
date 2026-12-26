---
component: UiCollapsibleGroup
status: experimental
since: "0.81.0"
why: >-
  Sections one under another need to read as one list: without a frame and lines between them, a closed row looks like a
  heading, and each app draws its own separators.
requirements:
  - id: R1
    text: Several sections may be open at the same time
    test: tests/collapsible.test.ts
  - id: R2
    text: A line stands between two rows, also where a row is another component around one collapsible
    test: e2e/collapsible-align.spec.ts
  - id: R3
    text: It adds no role, name or state, so a screen reader hears the same as without it
    test: tests/collapsible.test.ts
a11y:
  pattern: Independent WAI-ARIA disclosures; the group itself is a plain box
  keyboard: As UiCollapsible; the focus ring stands inside its row, because the rows touch
consumers:
  - UiAccordion
  - demo/examples/CollapsibleGroupExample.vue
static_twin: none
alternatives_rejected:
  - { option: a multiple prop on UiAccordion, reason: "its v-model is one open name, which has no meaning when several are open" }
  - { option: expand all and collapse all buttons, reason: "worth their place only from four sections up, and no app has such a group yet" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for two or more sections one under another, such as the parts of a settings dialog. Do not use it for one section,
or for sections with other content between them that is not a part of the list.

Which one: pick UiCollapsibleGroup when several sections may stay open. Pick UiAccordion when opening one must close the
others. Both look the same.
