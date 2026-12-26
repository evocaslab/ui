# chore/drop-copied-scripts-3

Closes HQ's `B-261223-drop-copied-scripts-ui`.

## What changed

- Deleted the copied HQ scripts nothing here needs: the session launcher and Remote Control autostart
  (`scripts/claude/`), and the backlog, chores, questions and manual-action scripts (`scripts/docs/`), with their
  test and the `backlog` hook.
- The core `docs-*` and `cc-*` recipe names stay as `n/a` stubs. Questions and manual actions are GitHub issues made
  with `gh`; tasks live in HQ's backlog.
- `just setup-check` no longer looks for `tmux` or reports user services.
