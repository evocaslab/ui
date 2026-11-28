# claude/fill-261126-visual-dark-user-menu-flaky

- `e2e/visual.spec.ts` opens each page with `openStyled` (a styled app root, one reload if the stylesheet was lost) and
  waits for the dark theme to be painted (the dark background on the app root), not only for a `v-theme--dark`
  class, and for `document.fonts.ready`. The spec keeps a trace on failure, so the next diff can be explained
  (B-261126-visual-dark-user-menu-flaky, R-2611260912-73b0).
- `openStyled` and the dark switch move to `e2e/styled.ts`; `e2e/phone-width.spec.ts` uses the same wait for the dark
  theme.
- Tests: `pnpm exec playwright test e2e/visual.spec.ts e2e/phone-width.spec.ts --repeat-each 5 --workers 16`.
