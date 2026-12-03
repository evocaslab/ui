---
id: B-261203-hq-web-adopt-toasts
status: todo
requested: 2026-12-03
request: R-2612031451-84f9
area: review
repo: evocaslab/hq
size: m
priority: 15
outcome: an action in HQ web (save, delete, send, copy) confirms itself with one shared toast, with Undo for destructive ones
---

# HQ web: replace `v-snackbar` with `UiToastHost` and `useToasts()`

The shared piece shipped in `evocaslab/ui` (`UiToastHost`, `useToasts()`, `pushUndo`, `history`, rules in
`docs/design/toasts.md`). `web/hq/src` has 15 files with `v-snackbar` or `UiErrorSnack` and none with `useToasts`
(measured 2026-12-03).

## Done when

- One `useToasts()` wrapper in `web/hq/src`, one `UiToastHost` in the app shell; every `v-snackbar` use goes through it.
- A delete that can be undone uses `pushUndo`; field errors stay inline (rules in `docs/design/toasts.md`).
- A test fails on a new bare `v-snackbar` in `web/hq/src`.
- The hand-back lists the screens changed and one screenshot of a toast.
