---
id: B-261204-problem-report-toast-errors
status: todo
requested: 2026-12-04
request: R-2612031110-9ef1
area: components
priority: 0
size: s
depends_on: B-261204-problem-report
outcome: the last error toasts of useToasts() fill the "Recent errors" of a problem report without app glue
---

# Problem report: recent errors from the toast history

`UiProblemReport` takes `source.errors` from the app. The design note
([app-shell-v2 section 5](../design/app-shell-v2.md#5-about-dialog-and-problem-reports)) wants the last few error toasts
of `UiToastHistory` there. Add a small pure helper (for example `toastErrors(history, max = 5)` returning
`ProblemReportError[]` from `ToastRecord`s with `kind: "error"`), export it, add it to the demo page and test it.

## Done when

- The helper maps the newest `max` error records (oldest first) to `{ message, at }`; other kinds are skipped.
- The demo example uses it with `useToasts()`.
