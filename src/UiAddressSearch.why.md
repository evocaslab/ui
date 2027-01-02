---
component: UiAddressSearch
status: experimental
since: "0.69.0"
why: >-
  Search-as-you-type over a geocoder needs a pause before calling, dropping overtaken answers, a keyboard-usable result
  list and three states that are easy to forget, so one field carries them over the app's own search function.
requirements:
  - id: R1
    text: It asks only after a pause and enough characters, and drops an overtaken answer
    test: tests/addressSearch.test.ts
  - id: R2
    text: A result is chosen by keyboard or click and the app gets its whole result object
    test: tests/addressSearch.test.ts
  - id: R3
    text: Loading, nothing found and a failed search are written and announced, and a failure can be retried
    test: tests/addressSearch.test.ts
  - id: R4
    text: The app's credit is shown under the results
    test: tests/addressSearch.test.ts
  - id: R5
    text: It takes the props every field takes, and its attributes go to the input
    test: tests/fieldContract.test.ts
a11y:
  pattern: The ARIA combobox with a listbox popup, focus kept in the input, and a status line
  keyboard: Up and Down move, Enter takes or retries, Escape closes then clears
consumers:
  - demo/examples/AddressSearchExample.vue
static_twin: none
alternatives_rejected:
  - { option: a built-in geocoder, reason: "each service has its own terms, rate limits and key" }
  - { option: a Vuetify autocomplete, reason: "the root entry's fields are plain HTML, and filtering is the server's here" }
sources:
  - https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
---

Use it where the matches come from a server. A short fixed list is `UiSelectField`. It needs no map, so it lives in the
root entry; the app's geocoder rules (rate limits, autocomplete terms, credit) stay with the app, through `delay`,
`min-length` and the `credit` slot.
