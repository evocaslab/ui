---
component: UiStartPageSetting
status: stable
since: "0.56.0"
why: >-
  People work from different pages, so each can choose which one the app opens after login, without a deep link being
  overridden.
requirements:
  - id: R1
    text: Is a radio group labelled and described by its texts; a disabled choice stays visible and cannot be picked.
    test: tests/startPage.test.ts
  - id: R2
    text: A pick updates the model and calls save.
    test: tests/startPage.test.ts
  - id: R3
    text: When save fails the previous choice returns and an alert says so.
    test: tests/startPage.test.ts
  - id: R4
    text: Picking the already chosen page keeps its saved filters and saves nothing.
    test: tests/setAsStartPage.test.ts
  - id: R5
    text: Embedded drops the card frame and keeps the legend for assistive technology.
    test: tests/startPage.test.ts
a11y:
  pattern: Native radio group in a fieldset with a legend
  keyboard: Tab reaches the group once, arrows move and select, Space or Enter selects
consumers:
  - UiSetAsStartPage
static_twin: none
alternatives_rejected:
  - { option: storing a URL as the start page, reason: "a stored choice id and allow-listed query keys cannot redirect off-site" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/radio/
---

Use it in personal settings, with `startPageTarget` in the router to apply the value only at the app root. Store the
value per user on the server so it follows them between devices. To set the current page in one click, use
`UiSetAsStartPage`.
