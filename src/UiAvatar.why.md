---
component: UiAvatar
status: stable
since: "0.58.0"
why: >-
  A person or account needs a small round picture that still works when there is no image or it fails to load, and that
  a screen reader hears as one named thing.
requirements:
  - id: R1
    text: It is one image named by its label, showing initials or the picture, and falls back to initials when it breaks
    test: tests/selection.test.ts
  - id: R2
    text: A badge adds its label to the name, and the badge drawing is hidden from assistive technology
    test: tests/selection.test.ts
a11y:
  pattern: One image (role img) with an accessible name, its parts decorative
  keyboard: Not focusable
consumers:
  - UiUserMenu
static_twin: none
alternatives_rejected: []
sources:
  - https://www.w3.org/WAI/tutorials/images/
---

Use it to mark a person, an account or a connected provider. Pick an initials colour with a contrast of at least 4.5 to 1
against white. Do not use it as a button; wrap it in one when it opens something.
