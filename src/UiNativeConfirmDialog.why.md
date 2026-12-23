---
component: UiNativeConfirmDialog
status: experimental
since: "0.71.0"
why: >-
  An app without Vuetify (a browser extension, a desktop shell) needs the same question as UiConfirmDialog, with the
  same safe focus and Esc rules, and would otherwise build its own dialog.
requirements:
  - id: R1
    text: The confirm button's accessible name includes the target.
    test: tests/nativeConfirm.test.ts
  - id: R2
    text: Focuses Cancel for a destructive or warning question and the confirm button otherwise.
    test: tests/nativeConfirm.test.ts
  - id: R3
    text: While busy the buttons are disabled and neither Escape nor a click outside closes it.
    test: tests/nativeConfirm.test.ts
  - id: R4
    text: Escape and a click on the backdrop cancel, and focus returns to the opener.
    test: e2e/native-dialog.spec.ts
a11y:
  pattern: WAI-ARIA APG modal dialog on a native dialog element, error in an alert region
  keyboard: Enter or Ctrl+Enter confirms, Escape cancels
consumers:
  - demo/examples/NativeConfirmExample.vue
static_twin: none
alternatives_rejected:
  - option: A renderer switch inside UiConfirmDialog
    reason: It would keep the Vuetify import in the module graph of an app that has no Vuetify.
sources:
  - DESIGN.md
  - https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
  - https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
---

Use it where Vuetify is not there. An app with Vuetify keeps `UiConfirmDialog`, which also has a typed confirmation
value and a close guard; this one has neither until an app needs them.
