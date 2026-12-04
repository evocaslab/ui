---
id: B-261130-relative-time-tap-exact
status: todo
requested: 2026-11-30
request: R-2611300041-e0c8
area: product
priority: 10
size: s
---

# `UiRelativeTime` shows the exact time on tap (phones)

The maintainer asked for the best phone UX (evocaslab/hq#250). That is option 1, a toggletip built into the component.
A phone has no hover, so a `title` never shows there. A slot (option 2) would leave every app to build its own tooltip.

- Tap, or Enter/Space when focused, opens a `role=tooltip` (toggletip pattern) with the exact time in the given
  `timeZone`. Escape, a second tap or a tap outside closes it. Hover and focus still set `title`.
- The `<time>` stays inline text: no button look, a 44 px touch target through padding, and a visible focus ring.
- Earlier work exists: commit `2e68892` ("UiRelativeTime shows the exact time on tap (toggletip)") on the archived
  history remote, branch `history/feat/relative-time-tap`, plus its row-click follow-up `750375f`. Reuse it where it
  still fits the current component.
- A row click must not fire when the time is tapped (the follow-up above).

## Test list

1. Tap and Enter open the tip with the exact time. Escape, a second tap and a tap outside close it.
2. The tip text follows `timeZone` and the day-only values.
3. A click on the time does not bubble to a clickable row.
4. An axe check, focus is kept, and the `title` fallback stays.

## Done when

- The tests above pass, `just demo-docs` ran, the visual baselines are regenerated, and the CHANGELOG has an Unreleased
  entry.
