---
id: B-261130-confirm-dialog-close-guard
status: todo
requested: 2026-11-30
request: R-2611300041-e0c8
area: product
priority: 10
size: s
---

# `UiConfirmDialog` can veto a close (`guard` prop)

The maintainer decided (evocaslab/hq#248) that the shared UI should cover this, so HQ web can drop its own
`ConfirmDialog`. Of the two options asked, option 1 is the better one, and it is the one to build:

- A `guard` prop: `() => boolean | Promise<boolean>`, called before every close path (cancel button, Escape, outside
  click, `update:modelValue` to false from inside). `false` keeps the dialog open.
- It is chosen over a `before-close` event with `preventDefault()` for three reasons. An event handler cannot be async
  (an unsaved-changes guard opens a second dialog and awaits it). One prop covers every close path in one place. Vue
  emits are not cancelable, so option 2 would need a hand-made event object.

## Test list

1. `guard` returns false: cancel, Escape and outside click all keep the dialog open.
2. An async guard that resolves to true closes the dialog. While it is pending, a second Escape does not call it again.
3. Without `guard`, behaviour is unchanged (the existing tests stay as they are).
4. Confirm is not guarded (it closes through `closeOnConfirm`).
5. An axe check and the focus return work as before.

## Done when

- The tests above pass, `just demo-docs` has updated the catalog, and the demo page shows the unsaved-changes example.
- CHANGELOG has an Unreleased entry (additive minor).
