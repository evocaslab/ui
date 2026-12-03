---
id: B-261203-toast-adoption-in-apps
status: todo
requested: 2026-12-03
request: R-2612031451-84f9
area: components
priority: 20
size: m
outcome: an action in JAS Bot or HQ (save, delete, send, copy) confirms itself with one shared toast, with an Undo for destructive ones
---

# Toast notifications for actions: the shared piece exists, the apps do not use it

Maintainer (R-2612031451-84f9, translated): do we need a toast-like notification about actions? Consult; implement in
the shared UI first, then use it in JAS Bot, HQ and the rest.

Measured 2026-12-03 (read the code): `UiToastHost` and `useToasts()` already exist in this repo (`src/UiToastHost.vue`,
`src/shell/toasts.ts`: polite `status` and `alert` live regions, kinds named in words, actions such as Undo, pause on
hover and focus, errors stay until closed, a demo `ToastsExample.vue`). Neither app uses them: report-bot's
`web/jasbot/src` has 0 files with `useToasts` and 53 with `v-snackbar` or `UiErrorSnack`; HQ's `web/hq/src` has 0 and
15. So the answer is yes, and the work is adoption plus the gaps below, not a new component.

## Done when

- A short consult note (`docs/design/toasts.md`, with sources: WAI-ARIA status and alert roles, WCAG 4.1.3 and 2.2.1,
  the Material and GOV.UK patterns) that fixes the rules: what deserves a toast (an action's result that leaves the
  screen unchanged), what does not (field errors, which stay inline), durations, stacking limit, Undo window, a
  persistent log for missed ones.
- Gaps filled in the shared piece: a `limit` with merge of identical messages, an Undo helper for deletes
  (`pushUndo(message, run)`), a "notification history" popover so a missed toast is not lost, tests and the demo.
- Adoption: report-bot replaces its `v-snackbar` uses through one `useToasts()` wrapper (a codemod-like script plus a
  per-page check), HQ web the same; a lint rule or test fails a new bare `v-snackbar`.
- The hand-back per app lists the screens changed and one screenshot of a toast.

## Progress

2026-12-03, slice 1 (branch `claude/fill-261203-toast-adoption-in-apps`): `docs/design/toasts.md`, `pushUndo`,
`history`. The popover is `B-261203-toast-history-popover`. Left: adoption in report-bot and HQ web (own repos), a
lint rule against a bare `v-snackbar`.

## Plan

1. Consult (Opus with web, `/consult toast notifications, cheap`), note in `docs/design/`.
2. Gaps in the shared piece, release.
3. Adoption items per app (`area: review`, `repo:` report-bot and HQ), parallel workers.

## Not in scope

Push notifications outside the browser; the HQ ntfy channel.
