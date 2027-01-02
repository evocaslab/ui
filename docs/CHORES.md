# Recurring chores

Work that comes back on a schedule. It is not [backlog](backlog/README.md): nothing here is ever "done". When you run
a chore, mention the date and outcome in the commit message (or in the item it produced) and add a
`Chore: <id>` trailer to that commit (one trailer per chore). `git log --grep='^Chore:'` shows when each chore last
ran; a chore is due (`weekly` after 7 days, `monthly` after 30; event-driven chores are never
due by date).

| Id | Chore | When | How |
| --- | --- | --- | --- |
| `git-cleanup` | Git cleanup | after landing, and monthly | `just git-cleanup --dry-run`, then `just git-cleanup`: deletes agent branches already merged into `origin/main` |
| `backlog-review` | Backlog review | weekly | this repo keeps no task files: the maintainers re-check the open items in their task tracker and the open [GitHub issues](https://github.com/evocaslab/ui/issues), and close finished ones |
| `maintainer-questions` | Maintainer questions | weekly | `gh issue list --label maintainer-question`: apply each answer, then `gh issue close <n> --comment "Applied in <commit>."`; mention blocking ones open for more than 3 days |
| `app-copies` | Shared UI adoption | weekly | `just q-app-copies --generic --format markdown`, and `just q-app-copies --format use <app folders> > docs/app-use.json` (own apps only; numbers, no names): count kit version, shared parts used and local copies across consumer apps, then refresh `docs/assortment-gaps.md` and `docs/improvements-ranked.md` when counts moved |
| `tools-upgrade` | Tools upgrade | monthly | `just setup-upgrade` (uv, uv tools, hook revisions), then `just q-check`; commit the config change |
| `deps-upgrade` | Dependency upgrade | monthly | `pnpm update` (Dependabot also opens pull requests), `uv lock --upgrade`, `uv sync --all-packages --all-groups`, `just q-check`; raise the floors in `package.json` and `pyproject.toml` that moved; uv itself via `just setup-uv-bump <version>` |
| `changelog-fold` | Changelog fold | monthly | fold the month's files in `docs/changelog/` into one `YYYY-MM-*.md` archive |
