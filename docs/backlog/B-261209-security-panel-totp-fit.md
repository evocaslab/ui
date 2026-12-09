---
id: B-261209-security-panel-totp-fit
status: todo
requested: 2026-12-09
request: R-2612092002-78cd
area: components
size: m
priority: 0
---

# UiSecurityPanel and UiTotpSetup: gaps that keep an app on its own composition

Found while moving an app's account-security card and authenticator step to `UiSecurityPanel` and `UiTotpSetup`. The
app already uses the panel's parts (`UiCredentialList`, `UiRecoveryCodes`, `UiStepUpDialog`, `UiFormDialog`,
`UiAuthCard`); these gaps stop the last step:

1. `UiMethod` has no "set up, date unknown" state: `created` set means set up and prints "added <date>", missing means
   not set up. An authenticator app whose server keeps no enrolment date cannot be shown as set up without a made-up
   date. Wanted: `created: true` (or a `setUp` flag) that shows "Set up" with no date.
2. `UiTotpSetup` is its own `<form>` with its own submit button, so it cannot sit inside `UiAuthCard` or `UiFormDialog`
   (nested forms, two primary buttons). Wanted: a `bare` prop (QR, secret and code field only, no form and no button;
   the host's form submits) so the sign-up card and the add-authenticator dialog can both use it.
3. `UiSecurityPanel` has no way to show the number of unused recovery codes (the app shows "10 left" without ever
   holding the codes), and no "sign out all other devices" action next to the sessions list.

Done when: each point has a prop or event, a spec, and an example on the demo page.
