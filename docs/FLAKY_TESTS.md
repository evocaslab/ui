# Flaky tests

A browser spec gets one retry (`retries: 1` in `playwright.config.ts`); a pass on the retry is printed as `flaky` in
the Playwright summary and gets a row below with the fix or the reason it stays. Two failures block. A spec failing over
10 % of runs moves to the quarantine lane (`QUARANTINE` in `scripts/quality/e2e.py`, cap `QUARANTINE_CAP`, a test fails
over the cap): it is left out of the landing set, `just q-e2e-quarantine` runs it, and it has a backlog item and a date.
The rule is the HQ practice "testing" (time, concurrency and flaky tests).

## Flaky now

| Test | Symptom | Suspected cause |
| --- | --- | --- |
| none known | | |

## Fixed

| Test | Cause | Fix |
| --- | --- | --- |
| `a11y-keys-forms.spec.ts` file-input:0 | suspected, not reproduced: chooser interception switched on next to each key press, so no `filechooser` event arrived | one listener for both keys (B-261224-file-input-keys-filechooser-flaky) |
| `visual.spec.ts` dark user menu | icon font still loading | wait for `document.fonts.ready` (B-261126-visual-dark-user-menu-flaky) |
| `visual.spec.ts` phone width | unstyled root | stylesheet settled first (B-261126-phone-width-unstyled-root-flaky) |

## Reading a failure

- `test-results/<test>/error-context.md` (page snapshot), the screenshot and `trace.zip` (`pnpm exec playwright
  show-trace <file>`).
- One test alone: `pnpm exec playwright test e2e/<spec>.spec.ts --grep '<title part>'`.
- Never run a second Playwright command in the same checkout while one runs (AGENTS.md, Component notes).
