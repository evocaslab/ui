# Toasts: when to use them

Written 2026-12-03 for B-261203-toast-adoption-in-apps (R-2612031451-84f9) from the standards below; no live web
consultation was run (the rules follow well-known guidance and the code already in `src/shell/toasts.ts`).

## Rules

- **A toast confirms the result of an action that leaves the screen unchanged**: saved, copied, sent, deleted. If the
  screen already shows the result (a row vanishes, a field changes), no toast, or only for an Undo.
- **Not a toast**: field and form errors (inline, next to the field, `aria-describedby`), anything the user must act on
  (a dialog or banner), long text, anything that must still be there when the user returns (a banner or the log).
- **Kinds**: `success` and `info` leave by themselves, `warning` too; `error` stays until closed (WCAG 2.2.1 Timing
  Adjustable: the user must be able to read it; errors are the ones that matter most).
- **Durations**: 5 s default (hover and focus pause the clock); 10 s with an Undo (`pushUndo`), because the user must
  notice the toast and reach the button. Never under 5 s for a message with more than a few words.
- **Stacking**: at most 5 on screen; the oldest non-error goes first. An identical message (same kind, no actions) is
  counted ("repeated 3 times"), not stacked.
- **Undo**: only for a destructive action that really can be reverted: `toasts.pushUndo("Milk deleted", restore)`.
  The delete happens at once; Undo runs the inverse. Without a real inverse, use a confirm dialog instead.
- **A missed toast is not lost**: `toasts.history` keeps the last 50 (message, kind, time, repeats), also after they
  close; an app may show it in a log or popover. The component for that is a follow-up (B-261203-toast-history-popover).
- **Announcing**: polite `role=status` for info, success and warning; `role=alert` for errors; both regions exist
  before the first toast so screen readers announce what is added (WCAG 4.1.3 Status Messages). The kind is written,
  not only coloured.
- **One path in an app**: every action confirmation goes through `useToasts()`; a bare `v-snackbar` is not added.

## Sources

- WAI-ARIA 1.2: `status` and `alert` roles, https://www.w3.org/TR/wai-aria-1.2/#status and `#alert`.
- WCAG 2.2: 4.1.3 Status Messages, https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html; 2.2.1 Timing
  Adjustable, https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html.
- Material Design, Snackbars (short, one line, one action, not for errors that need action).
- GOV.UK Design System: notification banner (what must persist is a banner, not a transient message).
