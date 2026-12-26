---
component: UiAccordion
status: stable
since: "0.57.0"
why: >-
  Some groups of sections should show one at a time, and that rule belongs to the group rather than to each page that
  wires several collapsibles together.
requirements:
  - id: R1
    text: Only one named section is open at a time
    test: tests/collapsible.test.ts
  - id: R2
    text: It starts with the section named by v-model, or none, and follows later changes from code
    test: tests/gaps.test.ts
  - id: R3
    text: Closing the open section reports null through v-model
    test: tests/gaps.test.ts
a11y:
  pattern: A group of WAI-ARIA disclosures where at most one is open
  keyboard: As UiCollapsible; Tab moves between the triggers
consumers:
  - UiCollapsible
  - demo/examples/AccordionExample.vue
static_twin: none
alternatives_rejected:
  - { option: making every group of sections exclusive, reason: "independent sections do not use it" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/accordion/
---

Use it when opening one section should close the others, with UiCollapsible children that have a name. Do not use it for
sections a person may want to compare side by side.

Which one: pick UiAccordion when opening one section must close the others. Pick UiCollapsibleGroup,
which looks the same, for sections that open independently, and the `useDisclosure` composable for a trigger that is not a section header (a table row's
detail toggle). It stays a separate component because the exclusive rule belongs to the group; UiCollapsible alone
keeps no group state.
