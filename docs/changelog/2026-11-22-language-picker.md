# feat/language-picker

- `UiLanguageSwitch` scales and can show flags (R-2611221023-c4fd). Reasoning:
  [decision 0001](../decisions/0001-language-picker.md).
  - `variant="auto"`: segmented up to `segmentedMax` (default 4), a menu above; a filter field in the menu from
    `searchMin` options (default 12), forced with `searchable`. The default `variant` stays `"menu"`.
  - `flags` (default off) with `LocaleOption.flag` (ISO region): small built-in SVG drawings, decorative, text name
    always kept. `LocaleOption.dir` and `localeDirection()` set `dir="rtl"` on right-to-left options; every option
    keeps its `lang`.
  - New texts `filter` and `noMatch` in `LocaleText`. The menu list is now an inner `role=menu` element in the panel.
- Tests: `tests/languagePicker.test.ts` (2, 5 and 20 options, flags on and off, keyboard, axe).
- Follow-up: `B-261122-language-picker-static` (framework-free variant for HTML artifacts).
