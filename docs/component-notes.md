# Component notes

Binding rules for agents, part of [AGENTS.md](../AGENTS.md) "Component notes".

- Where a command guard refuses local test and browser runs (this repo's heavy checks run on hosted CI), get new
  screenshot baselines from CI: push the branch, `gh workflow run check.yml --ref <branch>`, `gh run download <run>
  -n test-results-rest-<n>` and copy each `*-actual.png` to `e2e/visual.spec.ts-snapshots/<name>-linux.png`. Look at
  the pictures before committing them.
- `mountAttached` drops the component's prop types, so `wrapper.setProps` fails `vue-tsc` (seen only on CI where local
  checks are refused): cast to a `Settable` type as `tests/dashboardParts.test.ts` does.
- A new shell text or component part grows the `map` and `root` entries past `tests/entryBudgets.json`: expect to raise
  the budget, in a commit with a `Gate-change:` line that gives the measured size.
- A new component's demo page goes after the existing pages of its group in `demo/registry.ts` (`tests/demoRoutes.test.ts`
  reads the neighbours of `accordion`), and an e2e spec named as a proof in its `.why.md` must mention the component by
  name (`tests/whyRecords.test.ts`).
- After a change to `demo/src/DemoPage.vue`, run `e2e/shell-matrix.spec.ts` and `e2e/pins-phone.spec.ts` (through
  `scripts/quality/pw-image.sh`): their element shots sit on the demo page. They pin the font (`e2e/visual.css`) and
  snap the element to a whole pixel (`snapToWholePixel`), so extra content above it should not move them.
- A test that runs `git` in a temp dir must first drop every `GIT_*` variable from `process.env` (see
  `tests/viteBuildInfo.test.ts`): hooks run vitest with `GIT_DIR` set, and `git init` would then rewrite the real
  repository's config (`core.bare=true` broke every worktree once).

- A new file in `src/static/` is registered in `package.json` `exports`, `FILES` of
  `scripts/release/static_manifest.py` (then `just release-static-manifest`), the list in `tests/staticManifest.test.ts`,
  `ENTRIES` in `tests/entryPoints.test.ts` and `tests/entryBudgets.json`.
- Class prefix `ui-collapsible`; the CSS (`src/collapsible.css`) is imported by the component, so consumers get it
  with the `.vue` file and need no extra import. The reduced-motion rule and the 44 px trigger are asserted by
  reading that file in `tests/collapsible.test.ts` (Vitest's CSS handling returns empty for `?raw`, and
  `import.meta.url` is not a `file:` URL in tests: use `readFileSync(resolve(process.cwd(), …))`).
- The demo app (`demo/src/App.vue`) styles the examples' own plain buttons and skips every button with a `ui-` class; a
  plain button in a library row goes in that rule's `:not(:where(…))` list. An example spaces its own blocks and
  `ui-btn` buttons (flex or grid `gap`). A layout bug seen only on a demo page may come from there: read the computed
  styles in Playwright before changing the library CSS (B-261126-list-toolbar-find-align).
- New CSS can trip a ratchet test elsewhere (`tests/radiusLiterals.test.ts` counts literal `border-radius` lengths; use
  `var(--ui-control-radius, 0.5rem)`): run the full `npx vitest run` once before `repos-ship`, not only the changed
  tests, because the ship has no local gate and a CI failure costs about 20 minutes. `just repos-ship` and
  `repos-landed` run from `~/dev/hq`, not from this repo (pipe them with `set -o pipefail`).
- Never run a second Playwright command in a checkout while its gate runs: each run first does `vite build` into the
  same `demo/dist/` and writes `test-results/`, so the other run's pages render nothing for 30 s and its traces vanish
  (ENOENT). Run it in another worktree, or after the gate (B-261126-phone-width-unstyled-root-flaky).
- A change to where focus is drawn (`focus.css`, `base.css`, a component's focus rule) can turn main red while the
  landing is green: the keyboard walk (`e2e/a11y-audit.spec.ts`) is in the slow set. Before landing, run the full
  suite on the branch (`gh workflow run check.yml --ref <branch>`); PR #324 broke main this way.
- The visual baselines allow a 1 % pixel diff, and `--update-snapshots` rewrites only failing shots: a small text
  change on a page passes and keeps the old PNG. Regenerate a page you changed with
  `npx playwright test e2e/visual.spec.ts --grep='<slug> matches' --update-snapshots=all` (B-261127-list-text-demo-provide).
  A new demo page needs the same command before the ship: the landing does not run `visual.spec.ts`, so missing
  baselines turn main's `e2e` red and block the release.
  Run its `e2e/worst-case.spec.ts --grep='<slug>'` too: a native `<input type="file">` is wider than 320 px and fails
  "control outside" unless it gets `max-width: 100%` (B-261129-app-generic-pieces).
- A new field or text on a demo page can drift a second visual test that shows the same page (the form-fields change
  broke the "filled variants" shots, found only by CI): after a demo-page change, run `visual.spec.ts` with the page's
  slug as a plain `--grep` (not only `'<slug> matches'`) and regenerate every shot that fails.
- After a change to `demo/src/DemoPage.vue`, run `pins-phone.spec.ts` and `shell-matrix.spec.ts`: they shoot one element
  of a demo page. An element shot goes through `snapToWholePixel` (`e2e/pin.ts`: pinned font, whole-pixel position), so
  content added above the element does not move its rows.
- Screenshot text is drawn with the font `e2e/visual.css` carries, never one installed on the host; a shot that is
  measured before it is taken adds that file to the page first.
- A test that renders a generic component (`UiDataTable`, `generic="T"`) through `h()` gets `T = unknown` and fails
  vue-tsc: write that consumer as a small SFC fixture under `tests/fixtures/` (the template infers `T`), never a cast.
  To fake the clipboard, define only `navigator.clipboard` (`Object.defineProperty`, removed in `afterEach`): a
  stubbed spread copy of `navigator` loses `userAgent` and Vuetify throws at `createVuetify`.
- axe runs on a mounted fragment, so tests disable the page-level `region` rule (`axeOptions`); every other rule stays on.
  jsdom computes no colours, so axe in Vitest never checks contrast: a contrast fix gets a Playwright spec that injects
  axe with only `color-contrast` (`e2e/filled-label-contrast.spec.ts`), and it must fail on the old CSS first.
- The filled field's label sits outside `.ui-field__box`, so it would take the host's `color`: it sets
  `color: var(--ui-field-fg, CanvasText)` itself, and `e2e/filled-label-contrast.spec.ts` asserts it equals the box's.
- The EFF word list has hyphenated words (`felt-tip`, `t-shirt`, `yo-yo`) and passphrases join with "-": a test that
  splits a phrase rejoins them (`joinHyphenated` in `tests/generatePassword.test.ts`), or it fails 1 run in 400.
- No Vuetify typography class (`text-caption`, `text-h6`, `text-body-medium`, ...) in a component. Vuetify 3 and 4
  share none of them and the peer range allows both, so a component sets its type size in its own CSS
  (`tests/vuetifyTypography.test.ts`). The demo runs on the dev major (4) and uses its MD3 names.
- Forced colours drop backgrounds and shadows, so a selected, current or pressed state drawn as a tint needs a
  `@media (forced-colors: active)` rule with `SelectedItem`/`SelectedItemText` (`tests/forcedColors.test.ts` fails
  without one). `focus.css` forces `outline-color: Highlight !important` there, so a selected item's focus ring moves
  outward (`outline-offset: var(--focus-offset, 2px)`) instead of changing colour. Shadows and scrims read
  `--ui-shadow-raised`, `--ui-shadow-overlay` and `--ui-scrim`; a raw colour outside a `var()` fallback fails
  `tests/rawColours.test.ts`.
- Components use `useId` for `aria-controls` ids: keep it inside `setup` (SSR-safe), never a module counter.
- A component is plain HTML + CSS unless it needs Vuetify's overlay or controls: `requires` in the catalog is read from
  its imports and `<v-…>` tags (`demo/catalogFacts.ts`), and `tests/plainParts.test.ts` mounts the others without
  Vuetify. A new component needs a job line in `demo/jobs.ts`.
- `UiListView` shows cards when its own box is under 600 px, and a demo example's box is narrower than the window: a
  browser test that needs the table sets the box or the window wide enough, and widens the table itself when it needs an
  overflow. Before landing a change of layout width, run the full suite on the branch.
