---
component: UiColorField
status: experimental
since: "0.56.0"
why: >-
  No reason to exist is stated in the repository: the source describes what the field does (palette swatches, the
  native colour input, a hex field and "No colour") but not which need it answers. Experimental until the maintainer
  records one.
requirements:
  - id: R1
    text: "The palette is a group with a legend, each swatch a real button named after its colour; the chosen one is pressed and carries a check mark, so the choice is never shown by colour alone."
    test: tests/dateColorFields.test.ts
  - id: R2
    text: "Any colour can be typed as hex or taken from the native picker; the model is #RRGGBB in upper case, a bad hex shows an error and leaves the model alone, and the none button clears it."
    test: tests/dateColorFields.test.ts
a11y:
  pattern: "fieldset with legend, toggle buttons with aria-pressed"
  keyboard: "every swatch and the none button are in the Tab order; Enter or Space picks; the picker and hex field are native inputs"
consumers:
  - demo/examples/DateColorFieldsExample.vue
static_twin: none
alternatives_rejected: []
sources: []
---

Use it for a colour that a person picks for a thing such as a label or a category, where a few suggested colours cover
most choices and an exact one is still possible. The empty string means no colour.

Reason it exists (recorded from the code and its consumer, not a stated maintainer decision): a consumer app lets a
person colour-code items, and a native colour input alone gives no suggested palette, no "none" state and no
non-colour cue for the chosen swatch; the field adds those (R1, R2). It stays `experimental` until the maintainer
confirms the need; if no second consumer appears, the proposal is to remove it and let that app keep its own copy.

It is not a design tool: there is no alpha channel, no HSL editing and no saved custom swatches.
