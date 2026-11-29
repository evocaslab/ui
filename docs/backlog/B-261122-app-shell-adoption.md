---
id: B-261122-app-shell-adoption
status: blocked
blocked_by: evocaslab/hq#253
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
  the answer to [evocaslab/hq#253](https://github.com/evocaslab/hq/issues/253); then land it in that app by its rules
  (full gate on the merged tree, `just a11y`, smoke). Lib gaps: `B-261123-shell-content-width-and-missing-text`.
- linguasensei: registered as `disabled` (R-2611221332-887c, not worked on); replace the hand-rolled rail footer and top bar with the shell; keep the app's nav entries and brand in
  the `nav` and `brand` slots (teleporto's `web/src/App.vue` and optiomni's are the reference).
