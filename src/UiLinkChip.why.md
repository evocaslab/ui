---
component: UiLinkChip
status: stable
since: "0.69.0"
why: >-
  A contact or profile link reads best as an icon with its address in plain sight, and the address has to stay visible
  on paper and to a screen reader; a chip built on the external-link rules keeps the new-tab, rel and scheme safety.
requirements:
  - id: R1
    text: The chip opens in a new tab with rel="noopener noreferrer" and turns a javascript address into "#"
    test: tests/linkChip.test.ts
  - id: R2
    text: The address shows as text without its scheme and the accessible name carries the translated "opens in a new tab"
    test: tests/linkChip.test.ts
  - id: R3
    text: A brand icon is decorative and every shipped icon names the simple-icons version it was copied from
    test: tests/linkChip.test.ts
  - id: R4
    text: The chip passes axe and is at least 44 px tall with a long address that breaks inside the word
    test: tests/linkChip.test.ts
a11y:
  pattern: A native link whose name is its visible text plus a hidden new-tab notice; the icon is decorative
  keyboard: Tab reaches it and Enter follows it
consumers:
  - demo/examples/LinkChipExample.vue
static_twin: none
alternatives_rejected:
  - { option: an icon-only link, reason: it hides where the link goes and has no name unless every author adds one }
  - { option: a runtime icon package, reason: it adds a dependency for icons that change rarely; icons are copied one by one with their version }
sources:
  - https://github.com/simple-icons/simple-icons
  - https://www.w3.org/WAI/WCAG22/Techniques/general/G201
---

Use it for a short row of contact, profile or source links where the address is worth showing. Use `UiExternalLink` for a
link inside a sentence.
