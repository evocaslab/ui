---
id: B-261206-ui-tokens-and-base-entries
status: todo
requested: 2026-12-06
area: product
priority: 3
size: m
---

# ui: generated `tokens.css`, `tokens.json` and `base.css` entries

Left over from `B-261205-ui-modular-entry-points`: the `chart/core`, `chart`, `static/*` and root entries landed with
import-alone tests and budgets (`tests/entryPoints.test.ts`); the charter's (HQ `docs/design/shared-ui-charter.md`,
section 4) token and base entries have no source in this repo yet.

## Done when

- `tokens.css` and `tokens.json` (DTCG) are generated from one source and exported; `base.css` (reset, typography,
  focus ring, forced colours, print) is exported and depends only on tokens.
- Each new entry has a row in `ENTRIES` of `tests/entryPoints.test.ts` and a number in `tests/entryBudgets.json`.
- The README "Entry points" table lists them and drops the "Not there yet" line.
