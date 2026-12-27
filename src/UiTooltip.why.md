---
component: UiTooltip
status: stable
since: "0.56.0"
why: >-
  A short description of a control, such as an icon button, that appears on hover and on keyboard focus and can be
  dismissed, as WCAG 1.4.13 asks of content that shows on hover or focus.
requirements:
  - id: R1
    text: The bubble describes the control through aria-describedby and the control keeps its own name
    test: tests/tooltip.test.ts
  - id: R2
    text: Ids already in aria-describedby stay, and unmounting removes only its own
    test: tests/tooltip.test.ts
  - id: R3
    text: It opens on hover and on keyboard focus and closes when the pointer or the focus leaves
    test: tests/tooltip.test.ts
  - id: R4
    text: Escape closes an open bubble and goes no further, and is left alone while the bubble is closed
    test: tests/tooltip.test.ts
  - id: R5
    text: With focusable the wrapper of plain content becomes a described tab stop
    test: tests/tooltip.test.ts
  - id: R6
    text: The bubble floats without shifting the layout and its fade is off under reduced motion
    test: tests/tooltip.test.ts
  - id: R7
    text: A bubble that would run past the side of the window opens towards the other side when it fits there
    test: tests/tooltip.test.ts
a11y:
  pattern: Tooltip with aria-describedby on the trigger
  keyboard: Focus opens, Escape dismisses, moving focus away closes
consumers:
  - UiPinToggle
  - demo/examples/TooltipExample.vue
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/
---

Use it to add a short hint to a control that already has a name. Never put information only here: it is not on screen
until someone hovers or focuses the control. Do not use it for content a person has to interact with.
