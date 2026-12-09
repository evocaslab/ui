---
id: B-261207-ui-chart-adoption
status: todo
requested: 2026-12-07
area: review
repo: evocaslab/ui
priority: 0
size: s
---

# Chart adoption in the apps (after the next tag)

Left over from `B-261206-ui-chart-static-element`. Work in other repos follows those repos' rules; each is a finding
there, filed once `@evocaslab/ui` has a tag with `chart` and `static/chart.js`.

## Done when

- HQ web `PaceLineChart` uses `UiChart` (HQ repo, `area: review`).
- The ommascan viewer's trend and severity charts use `UiChart` or `<ui-chart>` (filed in that repo).
- Folio's Rust copy of the core passes the fixtures in `src/chart/fixtures/` (filed in that repo).
- Each item above exists in its repo's backlog; this item is then deleted.
