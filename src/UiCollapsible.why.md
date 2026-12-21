---
component: UiCollapsible
status: stable
since: "0.57.0"
why: >-
  Sections that open and close need one disclosure that keeps typed values, hides closed content from assistive
  technology and can remember what the person chose.
requirements:
  - id: R1
    text: The trigger is a real button whose aria-expanded flips and whose aria-controls names the region
    test: tests/collapsible.test.ts
  - id: R2
    text: A collapsed region is inert and its form field stays mounted, unless lazy
    test: tests/collapsible.test.ts
  - id: R3
    text: Reveal opens the section and a later false never closes what the person opened
    test: tests/collapsible.test.ts
  - id: R4
    text: Actions in the header sit outside the trigger and the heading and never toggle the section
    test: tests/collapsible.test.ts
  - id: R5
    text: The person's toggle is remembered under the persist key and restored after a remount
    test: tests/gaps.test.ts
a11y:
  pattern: WAI-ARIA disclosure, with the button inside the heading when there is one
  keyboard: Tab reaches the trigger, Enter or Space opens or closes, focus stays on the button
consumers:
  - UiAccordion
  - UiNav
  - demo/examples/CollapsibleExample.vue
static_twin: none
alternatives_rejected:
  - { option: removing the body when closed by default, reason: "typed values would be lost; lazy is there for content that is costly to mount" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
---

Use it for optional or secondary content under a title. Do not use it for switching between views of one page (that is
UiTabs) or to hide something the person must see to finish the task.
