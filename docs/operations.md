# Operations

Binding rules for agents, part of [AGENTS.md](../AGENTS.md) "Operations".

Rules for a repo that runs a service or keeps data; mark a rule "n/a" in the repo's own file when it does not
apply yet. Start from the stubs `docs/runbook.md` and `docs/incidents/`.

- Observability and incidents ([HQ page](https://hq.evocaslab.com/id/P-175sg/observability-and-incidents)),
  once a service runs unattended: liveness and readiness routes, structured logs without secrets, an external check
  that tells the maintainer; keep `docs/runbook.md` current in the same branch as any change to a failure mode;
  after an incident write `docs/incidents/I-YYMMDD-<slug>.md` and turn each follow-up into a backlog item.
- Backup and restore ([HQ page](https://hq.evocaslab.com/id/P-qzvjd/backup-and-restore)), once
  the repo keeps data: inventory, RPO and RTO in the runbook; a scheduled, verified backup with a copy off the host
  (SQLite: online backup API, never `cp` a live database); a restore drill before the repo counts as done and then
  quarterly (a row in `docs/CHORES.md`).
- Releases and versions ([HQ page](https://hq.evocaslab.com/id/P-mffes/releases-and-versions)):
  cut from a green `main` by a recipe, never by hand; `just release-check` (`scripts/release/check.sh`) fails when
  the tag differs from the pyproject version, the tree is dirty or the tag exists (point it at the released
  package's pyproject); SemVer for packages; release notes from `docs/changelog/`; publishing and promoting to
  production are the maintainer's steps; a service keeps the previous release and pre-migration backup for rollback.
