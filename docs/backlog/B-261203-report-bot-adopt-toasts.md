---
id: B-261203-report-bot-adopt-toasts
status: todo
requested: 2026-12-03
request: R-2612031451-84f9
area: review
repo: auto-joint-lab/report-bot
size: m
priority: 15
outcome: an action in JAS Bot (save, delete, send, copy) confirms itself with one shared toast, with Undo for destructive ones
---

# report-bot: replace `v-snackbar` with `UiToastHost` and `useToasts()`

The shared piece shipped in `evocaslab/ui` (`UiToastHost`, `useToasts()`, `pushUndo`, `history`, rules in
`docs/design/toasts.md`). `web/jasbot/src` has 53 files with `v-snackbar` or `UiErrorSnack` and none with `useToasts`
(measured 2026-12-03). This repo is a sensitive client app: its content stays on this machine; only generic code leaves.

## Done when

- One `useToasts()` wrapper, one `UiToastHost` in the shell; every `v-snackbar` use goes through the wrapper, done per
  page with a check of each screen.
- A delete that can be undone uses `pushUndo`; field errors stay inline.
- A test or lint rule fails on a new bare `v-snackbar`.
- The hand-back lists the screens changed and one screenshot of a toast.
