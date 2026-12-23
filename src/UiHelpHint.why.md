---
component: UiHelpHint
status: stable
since: "0.56.0"
why: >-
  Filters, sorts and field labels need a short explanation that does not take room on the page and that works for hover,
  keyboard and touch alike; a `title` attribute reaches only a mouse user.
requirements:
  - id: R1
    text: Opens on hover, focus and tap or click; stays while the pointer is on it; Escape or a tap outside closes it.
    test: tests/helpHint.test.ts
  - id: R2
    text: Optional media is always muted, loads on the first open only and never shows without a text description.
    test: tests/helpHintMedia.test.ts
  - id: R3
    text: Under reduced motion the still poster shows and the clip is not requested.
    test: e2e/help-hint-media.spec.ts
  - id: R4
    text: A clip longer than 5 s, or of unknown length, has a pause button reachable by keyboard and touch.
    test: tests/helpHintMedia.test.ts
a11y:
  pattern: Toggletip; a tooltip when text only, a named group with aria-expanded on the button when it has media
  keyboard: Focus opens it, Tab reaches the pause button of a long clip, Escape closes it and returns focus
consumers:
  - UiFiltersPanel
  - UiListView
  - UiMultiSelectField
  - UiQuickFilters
  - UiSelectField
  - UiSortChips
  - UiTextField
  - UiViewMenu
  - demo/examples/HelpHintExample.vue
static_twin: none
alternatives_rejected:
  - { option: a second rich tooltip component, reason: "it would repeat the same open, close and placement rules" }
  - { option: the native video controls, reason: they offer sound and fill a bubble of this size }
  - { option: an animated GIF, reason: it cannot be paused and ignores reduced motion }
sources:
  - https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html
  - https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
---

Use it for one or two sentences about a control. The media only supports the text: whatever the clip shows must also be
said in `description`.
