---
id: B-261204-pinned-links-arrows-tablet
status: todo
requested: 2026-12-03
request: R-2612031110-9ef1
area: components
priority: 5
size: s
outcome: the open `UiPinnedLinks` list moves with the arrow keys, and a tablet-width screenshot is in the baselines
---

# UiPinnedLinks: arrow keys in the open list, tablet screenshot

Left over from HQ `B-261203-ui-pinned-pages-component` (the phone collapse landed in PR #12).

## Done when

- In the open list, Up and Down (and Home, End) move between pinned pages, Enter opens, Escape closes and returns
  focus; a test per key.
- A tablet-width (about 768 px) visual baseline, light and dark (`e2e/visual.spec.ts`, regenerate as AGENTS.md says).
