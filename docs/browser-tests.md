# Browser tests by tier

Binding rules for agents, part of [AGENTS.md](../AGENTS.md) "Dev flow".

- Browser tests by tier live in `scripts/quality/e2e.py`: the named smoke journeys (`SMOKE`, 5 to 10), the changed-path
  map (`PATH_MAP`) and the suites that open every demo page (`SLOW`, never picked by a path). A new spec gets a place
  in one of them or a line in the map (`tests/test_e2e_tiers.py` fails otherwise). `just q-e2e` runs the landing set,
  `just q-e2e-full` the whole suite.
- The browser is the pinned image in `e2e/playwright-image.env` (digest, version = `@playwright/test`), here through
  `scripts/quality/pw-image.sh` (Docker; the server is the installed `node_modules` Playwright, mounted read-only,
  so a run downloads no package; `UI_E2E_BROWSER=host` skips it) and in CI as the job container. Screenshot
  baselines are made only there: `just q-shots` checks every screenshot spec, `just q-shots --update-snapshots`
  regenerates them (some specs only: `scripts/quality/pw-image.sh pnpm exec playwright test <specs>
  --update-snapshots`), never with a host browser. Bump version, digest and `check.yml` together
  (`tests/playwrightImage.test.ts` checks them). Where the machine refuses a local browser run, take them from CI, which
  runs the same image: `gh run download <run id>` and copy each `*-actual.png` of the failed `visual` tests to
  `e2e/visual.spec.ts-snapshots/<name>-linux.png`, after looking at it.
- `page.goto` to the address already open, when it differs from nothing but the same `#` part, does not reload the page:
  a spec that loops over widths or themes leaves its state (edit mode, an open menu) behind for the next round. Put the
  state back at the end of each round, or call `page.reload()`.
- A new demo page or guide commits its light, dark and uk baselines with it: `tests/visualBaselines.test.ts` (no
  browser, runs on every pull request) fails without them.
- The full suite does not block a landing; it blocks the release. The release accepts a `just q-e2e-full` record of the
  same tree, or a `check.yml` run of the same commit with every `e2e` leg green. No record is not a pass; for a commit
  CI skipped (docs only, or a cancelled run) start one with `gh workflow run check.yml --ref main`.
- `just q-e2e-full` waits for HQ's machine-wide heavy lock (`hq machine-heavy`) where `hq` is installed, so parallel
  sessions run one full suite at a time.
- `pages.yml` and `release.yml` each have a `record` job (`e2e.py passed --wait`): the site is deployed and the tarball
  built only when check.yml's `e2e` legs of that commit are green (for the site, a docs-only commit takes its parent's).
  A local record does not count there.
- A red `e2e` on main is fixed forward before the next feature landing.
- Deviation from gate-tiers: a changed path that the map does not know adds no spec at the landing (smoke only), because
  main, the nightly run and the release run everything. One exception: `SHOT_MAP` runs the `visual` shots of the
  changelog, home and getting-started pages when `CHANGELOG.md` or `package.json` change, since they show release data.
- Slow suites the landing runs in part (reviewed 2027-01-02 against main's red runs since 2026-12-22): a changed
  `demo/examples/<Name>Example.vue` or `demo/src/<Name>Page.vue` runs that page's `visual` shots and keyboard walk
  (stale baselines were the most common miss), and a change of `src/focus.css` or `src/base.css` walks one canary page
  (a lost focus ring fails every page). A new `<Name>` must give the page's slug in kebab case to be picked up.
