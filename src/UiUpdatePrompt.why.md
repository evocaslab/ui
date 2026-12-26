---
component: UiUpdatePrompt
status: stable
since: "0.56.0"
why: >-
  A page that runs an older version than the server should offer a reload and leave the moment to the person, who may be
  in the middle of something.
requirements:
  - id: R1
    text: It is a status region that says nothing until an update is available
    test: tests/shell.test.ts
  - id: R2
    text: When available it shows the message, the version if given and a Reload button
    test: tests/shell.test.ts
  - id: R3
    text: Reload runs beforeReload and then emits reload; the component never reloads by itself
    test: tests/shell.test.ts
  - id: R4
    text: With dismissible it also shows a Later button that emits dismiss and nothing else; without it there is no such button
    test: tests/shell.test.ts
a11y:
  pattern: A WAI-ARIA status region with a native button
  keyboard: Tab reaches Reload, Enter or Space presses it
consumers:
  - UiUserMenu
static_twin: none
alternatives_rejected:
  - { option: reloading as soon as a new version is seen, reason: "the user should finish what they are doing first" }
sources:
  - https://www.w3.org/TR/wai-aria-1.2/#status
  - https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
---

Use it with useUpdateCheck, passing its updateAvailable, and reload the page on the reload event. Do not use it for data
that is out of date while the page's code is current (UiStaleTabNotice) or an older server (UiServerOlderNotice).

With a service worker (vite-plugin-pwa, registerType prompt), pass needRefresh from useRegisterSW as available, call
updateServiceWorker(true) on the reload event, and set needRefresh to false on dismiss; dismissible adds the Later
button that emits it.
