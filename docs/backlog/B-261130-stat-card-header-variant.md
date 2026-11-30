---
id: B-261130-stat-card-header-variant
status: todo
requested: 2026-11-30
request: R-2611300041-e0c8
area: product
priority: 10
size: s
---

# `UiStatCard` header layout variant

The maintainer decided (evocaslab/hq#249): "We can allow more customizability." Add `variant="header"`. It has an
icon slot drawn as a tonal avatar, a title row above the number, and an accent from `--ui-*` variables (an error or
attention accent included). HQ web's `StatCard` on Home can then move to the shared card without changing its look.

## Test list

1. With `variant="header"`, the icon slot renders as the avatar and the title is above the value.
2. The default variant renders exactly as before.
3. The accent reads a `--ui-*` variable, and no raw colour is used (`tests/rawColours.test.ts`).
4. Forced colours keep the accent visible (`tests/forcedColors.test.ts`).
5. An axe check.

## Done when

- The tests above pass, the demo page shows both variants, `just demo-docs` ran, and the visual baselines for the page
  are regenerated.
- CHANGELOG has an Unreleased entry (additive minor).
