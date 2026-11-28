---
id: B-261101-shell-adoption
status: blocked
requested: 2026-11-01
area: review
---

# Adopt the ui list engine and app shell in the apps

`ui` 0.3.0 to 0.9.0 ship the list engine and the shell. Adoption is per app, each by that app's own rules:

- A client app (its own backlog): the list engine (saved views, column chooser, density, j/k/x row keys), then
  nav, theme/language, page templates, version/update prompt from the shell; its local copies go away.
- HQ web and teleporto: `B-261101-library-ui-package`.
- Form fields (`PasswordField`, icon-led text field): shipped in `ui` as `UiPasswordField`, `UiNewPasswordField`,
  `UiTextField`; HQ web keeps `PasswordField.vue` for the Vuetify look (see `B-261102-ui-gaps-from-hq-adoption`).

## Progress (2026-11-06, R-2611061228-a223)

The `ui` side is done: list engine, shell and form fields are released (v0.31.0 now). What is left is per app, in each
app's own repo and backlog (`B-261101-library-ui-package`,
`B-261101-form-fields-ui` in HQ); nothing is pickable in `ui`. Kept open as the pointer; delete it when the apps have
adopted the shell.

Blocked (2026-11-08): waiting on the apps' own adoption items above; nothing to do in `ui`.
