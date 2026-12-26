---
component: UiSetAsStartPage
status: stable
since: "0.56.0"
why: >-
  Setting the start page is easiest from the page itself, with its current filters, instead of finding it in a settings
  list.
requirements:
  - id: R1
    text: Saves this page with only its allowed filters, never a URL, and announces it.
    test: tests/setAsStartPage.test.ts
  - id: R2
    text: When this page with these filters is saved it is pressed and labelled so, and pressing again clears it.
    test: tests/setAsStartPage.test.ts
  - id: R3
    text: The same page with different filters is not shown as pressed.
    test: tests/setAsStartPage.test.ts
  - id: R4
    text: A failed save shows an alert and emits error, not saved.
    test: tests/setAsStartPage.test.ts
a11y:
  pattern: Toggle button with aria-pressed, a changing label and a polite status
  keyboard: Enter or Space saves or clears
consumers:
  - demo/examples/StartPageExample.vue
static_twin: none
alternatives_rejected:
  - { option: storing the page URL, reason: "a stored choice id and allow-listed query keys cannot redirect off-site" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

Use it in the header or overflow area of a page that can be a start page, with the same ids and stored value as
`UiStartPageSetting`. To keep several pages one click away, use pins (`UiPinToggle`).
