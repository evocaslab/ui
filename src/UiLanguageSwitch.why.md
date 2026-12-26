---
component: UiLanguageSwitch
status: stable
since: "0.65.0"
why: >-
  A language is chosen by its own name, not by a flag, and the control must scale from two languages to dozens without
  each app redesigning it.
requirements:
  - id: R1
    text: Offers the languages by native name with the current one marked, and hides itself below two languages.
    test: tests/languagePicker.test.ts
  - id: R2
    text: Has a static twin that behaves the same on pages without Vue.
    test: tests/staticLanguagePicker.test.ts
  - id: R3
    text: A filter narrows long lists by name, short name and code, ignoring case and accents.
    test: tests/languagePicker.test.ts
  - id: R4
    text: Flags are off by default; when on they are decorative and the text name stays.
    test: tests/languagePicker.test.ts
  - id: R5
    text: Every option keeps its own `lang`, and right-to-left ones get `dir`.
    test: tests/languagePicker.test.ts
a11y:
  pattern: WAI-ARIA APG menu button (menu) or radio group (segmented)
  keyboard: Arrows move, Enter or Space selects, Escape closes the menu
consumers:
  - UiUserMenu
static_twin: static language picker (src/static/language-picker.js)
alternatives_rejected:
  - { option: flags as the language, reason: a language is not a country; flags stay an opt-in decoration }
  - { option: a native select, reason: no right-to-left or `lang` per item and no filter for long lists }
sources: ["docs/decisions/0001-language-picker.md", "docs/static-language-picker.md"]
---

Use it for the app's interface language. See `docs/decisions/0001-language-picker.md` for the full decision. Do not
use it to pick a content translation inside a document.
