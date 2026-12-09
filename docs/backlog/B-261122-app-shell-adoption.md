---
id: B-261122-app-shell-adoption
status: todo
requested: 2026-11-22
area: review
size: m
---

# Adopt UiAppShell and UiNavFooter in the apps

`UiAppShell` and `UiNavFooter` shipped in v0.37.0 (2026-11-22, R-2611221025-b43e). Adoption is per app, each by that
app's own rules (a branch in the app's worktree, its gate; optiomni and a client app have live writers, so coordinate with
them). Release step done. Status 2026-11-23: teleporto landed (`165ce30`) and optiomni landed (`b7c3dd0`); the client app
and linguasensei are not started. Lib gaps the two adoptions found: `B-261123-shell-account-and-update-badge` (landed, `dc3b694`, before the fresh-repo
swap) and `B-261123-shell-bare-and-bar-token` (landed, `21f9973`, before the fresh-repo swap). Remaining:

- The client app: done on branch `feat/app-shell-adoption` in its repo (gate passed, no browser check), NOT
  landed: it drops the Alt+M hidden-menu mode (the lib has no hidden state, `B-261122-shell-hidden-menu`). Waiting for
  the answer to [evocaslab/ui#28](https://github.com/evocaslab/ui/issues/28); then land it in that app by its rules
  (full gate on the merged tree, `just a11y`, smoke). Lib gaps: `B-261123-shell-content-width-and-missing-text`.
- linguasensei: registered as `disabled` (R-2611221332-887c, not worked on); replace the hand-rolled rail footer and top bar with the shell; keep the app's nav entries and brand in
  the `nav` and `brand` slots (teleporto's `web/src/App.vue` and optiomni's are the reference).

## Decisions 2026-11-30 (R-2611300041-e0c8)

- evocaslab/ui#28 / evocaslab/hq#253: "Improve Shared UI and adopt." The lib first gets the hidden-menu state
  (`B-261130-shell-hidden-menu-state`, done: `menu="hidden"` with storage; the shortcut is the app's). Then the client
  app's branch keeps Alt+M on the shell and lands by that app's rules.
- evocaslab/hq#251: "All the apps must use shared UI." Every app adopts the shell: HQ web (its own `AppShell.vue`
  goes) and the second client app join the list above. Each app's adoption is a backlog item in that app's own repo.
