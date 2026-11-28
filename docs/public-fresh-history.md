# Going public: fresh-history dry run

Item `B-261124-public-emails`; rule 2 of HQ's
[public-repo-standard](https://github.com/evocaslab/hq/blob/main/practices/public-repo-standard.md). Dry run of
2026-11-24: nothing was created or changed outside this file.

## Why

The history has 345 commits by three identities: the maintainer's personal mailbox (the large majority), `land-batch`
at `hq.local` (HQ's batch lander) and the Dependabot noreply address. Only the personal mailbox is outside the check's
safe list. The working tree holds no personal address (a search for the mailbox domain finds only the backlog item
that names the problem), so the leak is in history only.

## Options

| Option | Effect | Cost |
| --- | --- | --- |
| A. Fresh public repo, one initial commit (recommended) | History and the old address stay in the private repo | Loses commit history and blame; the CHANGELOG keeps the story |
| B. Rewrite this repo's history (`git filter-repo` mailmap) | Keeps 345 commits under a noreply address | Every hash changes; open branches, worktrees, tags and consumers' pins break; hard to undo |

Recommendation: A. Keep this repo private (or archive it) after the new one is proven. Either way set
`git config user.email <id>+<user>@users.noreply.github.com` for every later commit.

## What the fresh repo would contain (604 tracked files)

Copied: `src/` (167), `e2e/` (164, with the visual baselines), `tests/` (68), `demo/` (68), `scripts/` (28),
`brand/` (19), `just/` (7), `.github/` (3), the root config (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`,
`tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`, `pyproject.toml`, `uv.lock`,
`justfile`, `needs.yaml`, `.pre-commit-config.yaml`, `.gitattributes`, `.gitignore`), `README.md`, `CHANGELOG.md`,
`ARCHITECTURE.md`, `AGENTS.md`, `CLAUDE.md`, and from `docs/`: `components.md`, `examples.md`, `boundaries.md`,
`runbook.md`, `security.md`, `changelog/`, `decisions/`, `incidents/README.md`.

Left behind (internal planning, not for readers): `docs/backlog/` (20 items, work notes for the private fleet),
`docs/research/` (a design note), `docs/agents/` (subagent instructions), `docs/CHORES.md`, `docs/README.md` entries
that point at them, and the whole git history.

## Before the switch

1. The maintainer chooses A or B (a `maintainer-question`).
2. Create the public repo and push the single commit (maintainer only: `manual-action`).
3. Check the other public-ready lines on that repo (license, workflows, GitHub settings, registry plan: items
   `B-261124-public-*`), then `just repos-public-ready evocaslab/ui` must print `ok      emails`.
4. Tags: tags are never moved, so the first public tag is the next release; the old tags stay in the private repo.
