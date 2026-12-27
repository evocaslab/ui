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
  - id: R6
    text: The trigger is never rounder than a control, so its text and chevron stay clear of them
    test: tests/collapsible.test.ts
  - id: R7
    text: The mark is centred on the row, also under a title of two lines
    test: e2e/collapsible-align.spec.ts
  - id: R8
    text: The row shows when it is open, under the pointer and pressed, and an open plain section has a line beside its body
    test: tests/collapsible.test.ts
a11y:
  pattern: WAI-ARIA disclosure, with the button inside the heading when there is one
  keyboard: Tab reaches the trigger, Enter or Space opens or closes, focus stays on the button
consumers:
  - UiAccordion
  - UiCollapsibleGroup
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

Which look: two or more sections in a row go in a UiCollapsibleGroup, as plain rows. `card` is for one section that stands
alone among other content, or inside another section. `plain` alone is for a section that is a part of the page and has its
heading. `link` is for a small extra inside a text or a form ("show more"). Do not mix plain rows and cards side by side.

Which one: pick UiCollapsible for a titled section that opens on its own. Pick UiAccordion when opening one section
must close the others. Pick the `useDisclosure` composable (the "Disclosure" demo page; UiCollapsible is built on it)
only when the trigger is not a section header, such as a button in a table row that reveals a detail row: it gives the
state, `aria-expanded` and `aria-controls` without the markup. They stay apart because the component owns the header
and region markup and the composable owns none, so merging them would force one markup on both.
