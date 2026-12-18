# November 2026

The month's per-branch entries, folded in date order.

## feat/collapsible: first component (2026-11-01)

- Repo set up from `repo-template` (variant `vue-package`, `774b38b`).
- `UiCollapsible`, `UiAccordion`, `useDisclosure` (the org's `collapsibles` practice) with Vitest + axe practice tests.
- Release `v0.1.0`: see [CHANGELOG.md](../../CHANGELOG.md).

## feat/demo-and-tests: demo app, examples, more tests (2026-11-01)

- `demo/` Vite + Vuetify app (`just demo`, `just demo-build`): one page per export, light/dark switch.
- `docs/examples.md` generated from `demo/examples/` (`just demo-docs`); `tests/demo.test.ts` ties exports, pages and
  doc together.
- New tests (`tests/dialogBehavior.test.ts`, `tests/gaps.test.ts`) and two fixes they found: dialog focus return,
  focus on "Keep editing". See [CHANGELOG.md](../../CHANGELOG.md).

## Small adoption fixes (0.24.0) (2026-11-02)

Stat card default slot, load section attributes, "1 row", Vite note; see [CHANGELOG.md](../../CHANGELOG.md).

## feat/collapsible-variants-rail: gaps HQ web found (2026-11-02)

- `UiCollapsible` variants and storage prefix, `useRailMode`, wider peer ranges (0.14.0); see [CHANGELOG.md](../../CHANGELOG.md).

## feat/copy-time-codes-refresh: four pieces the apps copied (2026-11-02)

- `UiCopyButton`, `UiRelativeTime`, `UiRecoveryCodes`, `UiRefreshButton` (+ `copyText`, `relativeTime`, `useNow`,
  `useAutoRefresh`), each with Vitest tests (axe, keyboard names, 44 px CSS, live status), a demo page and a section in
  `docs/examples.md`. Version 0.13.0 prepared in `CHANGELOG.md`; the tag is cut from `main` after landing.

## feat/dashboard-parts: gaps seen in consumer copies (2026-11-02)

- `UiStatCard`, `UiSummaryChips`, `UiBusyOverlay` (0.16.0); see [CHANGELOG.md](../../CHANGELOG.md).

## feat/error-snack: shared from an app (2026-11-02)

- `UiErrorSnack` and `UiNewPasswordField` `confirm` (0.18.0); see [CHANGELOG.md](../../CHANGELOG.md).

## feat/field-errors-theme: gaps HQ web found (2026-11-02)

- `errors` list and `--ui-field-bg` / `--ui-field-fg` on the text and password fields (0.15.0); see [CHANGELOG.md](../../CHANGELOG.md).

## Fields, dialogs and list parts (0.22.0) (2026-11-02)

Shared from HQ web and two apps; see [CHANGELOG.md](../../CHANGELOG.md).

## UiFileInput (feat/file-input) (2026-11-02)

`UiFileInput` adds files by picker, drag and drop and clipboard paste with one set of checks, from the practice
the org's `file-upload-ui` practice (HQ request R-2611021338-7c2b).

- `checkFiles` / `matchesAccept` / `formatBytes` / `filesOf` / `dragHasFiles` are plain functions for apps that
  build their own zone.
- Texts `file*` in the shell config; demo page and `docs/examples.md` updated.
- Tests: picker, drop, paste (and not text), paste-anywhere clean-up, disabled, list with progress/cancel/retry,
  translated words, axe, 44 px.

## HQ adoption gaps (0.23.0) (2026-11-02)

Link slot, Error and hint in the load section, numbered pager, stat card states; see [CHANGELOG.md](../../CHANGELOG.md).

## UiLoadSection and UiListPager (0.21.0) (2026-11-02)

Shared from HQ web and two apps; see [CHANGELOG.md](../../CHANGELOG.md).

## Look variables (0.25.0) (2026-11-02)

Themeable field, card and error look plus the `ui-material` preset; see [CHANGELOG.md](../../CHANGELOG.md).

## feat/new-password: gaps seen in consumer copies (2026-11-02)

- `UiNewPasswordField` and a merged `aria-describedby` on the text fields (0.17.0); see [CHANGELOG.md](../../CHANGELOG.md).

## Quadrant board (0.26.0) (2026-11-02)

`UiQuadrantBoard` for Eisenhower-style task matrices; see [CHANGELOG.md](../../CHANGELOG.md).

## UiSelectionBar and UiAvatar (0.20.0) (2026-11-02)

Two pieces shared from a client app: the bulk-selection list header (`SelectionBar`) and the initials/image avatar
(`EntityAvatar`). Both are plain HTML + CSS; the page keeps the selection state and the bulk actions.

## feat/totp-server-older: shared from two apps (2026-11-02)

- `UiTotpSetup`, `UiServerOlderNotice` (0.19.0); see [CHANGELOG.md](../../CHANGELOG.md).

## Credential kit (feat/credential-kit) (2026-11-04)

Slice 4 of the auth plan (HQ request R-2611041801-907e, backlog `B-261104-auth-s4-ui-credential-kit`): shared Vue
components so HQ and two other apps stop copying one app's local `SecurityKeys`, `StepUpPrompt` and passkey code.

- `UiCredentialList`, `UiPasskeyEnrolButton`, `UiPasskeySignInButton`, `UiStepUpDialog`, `UiReadinessNotice`: props in,
  events out; the app does the API calls and the WebAuthn ceremony. Relying-party ids are per app (`rp-id` prop).
- Browser feature detection is a plain function (`passkeyProblem(rpId, env)`), so apps and tests can reuse it.
- Not done here: that app swapping its local copies (a later slice); a login second-factor step (`SecondFactorStep`)
  is not extracted yet.
- Tests: list, rename keyboard and focus, last-way-in refusal, unsupported reasons, step-up methods, axe.

## fix/plural-allowed-forms (2026-11-07)

- `pluralFormProblems` allows a leading `zero` form: `DEFAULT_PLURAL_FORMS` lists the allowed counts per locale (en 2-3,
  ru 2-4). Found by running 0.33.0 against one app's locales, where it flagged 25 valid messages. Released as 0.33.1.

## feat/plural-quantity (2026-11-07)

- `uiPlural(count, forms, locale)`: the word for a count from two (`one`, `other`) or three (`one`, `few`, `many`) forms,
  by the locale's CLDR rules. `pluralFormProblems(locales, expected)` returns lines for a count message whose number of
  `|` forms differs from what its locale needs (`DEFAULT_PLURAL_FORMS`: en 2, ru 3, ...); use it in an i18n spec.
- `parseQuantity`, `toMilli`, `fromMilli`, `quantityStep`: decimals typed with a comma or a dot, kept as integer
  thousandths; empty is "by eye", step 50 for g/ml and 1 otherwise.
- Closes `B-261105-plural-forms-check`; part of `B-261105-fractional-quantity-field` (the field component is left).

## docs/refactor-tdd-boundaries (2026-11-10)

- Smell scan (HQ smell-to-rule table): no oversized component; the repo has no ESLint, filed as `B-261110-lint-smell-rules`.
- `docs/boundaries.md`: what `ui` owns vs what apps own. Short refactoring, TDD and boundaries rules in `AGENTS.md`.
- Closes HQ `B-261109-ui-refactor-tdd-ddd`.

## feat/language-picker (2026-11-22)

- `UiLanguageSwitch` scales and can show flags (R-2611221023-c4fd). Reasoning:
  [decision 0001](../decisions/0001-language-picker.md).
  - `variant="auto"`: segmented up to `segmentedMax` (default 4), a menu above; a filter field in the menu from
    `searchMin` options (default 12), forced with `searchable`. The default `variant` stays `"menu"`.
  - `flags` (default off) with `LocaleOption.flag` (ISO region): small built-in SVG drawings, decorative, text name
    always kept. `LocaleOption.dir` and `localeDirection()` set `dir="rtl"` on right-to-left options; every option
    keeps its `lang`.
  - New texts `filter` and `noMatch` in `LocaleText`. The menu list is now an inner `role=menu` element in the panel.
- Tests: `tests/languagePicker.test.ts` (2, 5 and 20 options, flags on and off, keyboard, axe).
- Follow-up: `B-261122-language-picker-static` (framework-free variant for HTML artifacts).

## chore/license (2026-11-24)

- Added `LICENSE` (MIT), `NOTICE` (code MIT, docs CC BY 4.0, brand reserved, Inter under OFL), `"license": "MIT"` in
  `package.json` and a README License section. Closes `B-261124-public-license` (R-2611240152-8d82).

## claude/fill-261124-public-architecture-docs (2026-11-24)

- Added `docs/user-stories.md` (app developer, app end user, maintainer; each story with a "done when" a test or the
  demo checks), linked from `docs/README.md`. `ARCHITECTURE.md` already existed. Closes
  `B-261124-public-architecture-docs` (R-2611240152-8d82), so the `architecture-docs` public-ready check passes.

## ci/self-hosted-runner (2026-11-25)

- `check` and `release` jobs take their runner from the repository variable `RUNNER` (a JSON label list, e.g.
  `["self-hosted","hq-ci"]` for HQ's ephemeral private runners), else GitHub-hosted `ubuntu-latest` (HQ
  `github-actions-runners` practice, rule 6). Saves hosted Actions minutes (HQ `B-261123-github-self-hosted-runners`,
  R-2611251145-a1c9).
- `check` skips docs-only changes (`**.md`, `docs/**`), can be started by hand (`workflow_dispatch`), and installs
  Playwright's system libraries (`--with-deps`, needs sudo) only on hosted runners.

## fix/phone-width-stylesheet (2026-11-26)

- `e2e/phone-width.spec.ts` opens each page with `openStyled`: if the app root is still unstyled (`display: block`)
  after 10 s, the page is reloaded once. A second miss fails, and its message lists every stylesheet request with its
  status or failure. Under gate load, the root once kept its classes but had no Vuetify styles for 30 s
  (B-261126-phone-width-unstyled-root-flaky, R-2611260625-27d5).
- The spec keeps a trace on failure (`trace: "retain-on-failure"`), so the network tab shows the stylesheet request.
- Tests: `pnpm exec playwright test e2e/phone-width.spec.ts --repeat-each 5`.

## claude/fill-261126-visual-dark-user-menu-flaky (2026-11-26)

- `e2e/visual.spec.ts` opens each page with `openStyled` (a styled app root, one reload if the stylesheet was lost) and
  waits for the dark theme to be painted (the dark background on the app root), not only for a `v-theme--dark`
  class, and for `document.fonts.ready`. The spec keeps a trace on failure, so the next diff can be explained
  (B-261126-visual-dark-user-menu-flaky, R-2611260912-73b0).
- `openStyled` and the dark switch move to `e2e/styled.ts`; `e2e/phone-width.spec.ts` uses the same wait for the dark
  theme.
- Tests: `pnpm exec playwright test e2e/visual.spec.ts e2e/phone-width.spec.ts --repeat-each 5 --workers 16`.
