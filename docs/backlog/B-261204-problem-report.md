---
id: B-261204-problem-report
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 6
size: m
outcome: a "Report a problem" form prefilled with version, page, user and browser, sent through the app's own callback
---

# Shell v2 slice 7: Report a problem

Slice 7 of [the design note](../design/app-shell-v2.md#build-slices) (HQ epic `B-261203-ui-app-shell-v2-nav-layouts`).
The name "Report a problem" is a shell text an app can override.

## Done when

- `buildProblemReport()` and `UiProblemReport` prefill version, page (allow-listed query keys only), user, browser,
  viewport, locale, time zone and optional recent errors; the user sees and can untick every field.
- Secret-looking values are redacted; no email unless the app gives one.
- The app sends through its `submit` callback; without it the fallbacks are "Copy as text" and a prefilled `issueUrl`
  link; the button shows only when `submit` or `issueUrl` is given.
- Four entry points (user panel Help row, About panel, error screen, shortcut).

## Progress

Done on branch `feat/problem-report`: the helper, `UiProblemReport`, the demo page, tests, baselines, and the error
screen (`UiErrorSnack` `reportable`, `UiErrorPage` `actions: ["report"]`, both emit `report`) and shortcut
(`useShortcuts`, shown in the demo) entry points.

Done in `feat/problem-report-about`: the About panel and dialog take `reportable` (a "Report a problem" button that
emits `report`) and `source` ("Copy diagnostic info" copies `buildProblemReport(source).text`).

Remaining (user-panel-v2's file; delete this item when it is in):

- User panel Help row (`UiUserMenu`, user-panel-v2): a "Report a problem" row, shown when
  `problemReportAvailable({ submit, issueUrl })`, that emits or opens `UiProblemReport`.

## Tests

Prefill fields; query allow-list; redaction patterns; unticked fields left out; submit success and failure; the URL
cut.
