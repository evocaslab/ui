---
id: B-261207-tag-release-and-local-screenshot-failures
status: todo
requested: 2026-12-07
area: quality
repo: evocaslab/ui
priority: 10
size: s
---

# 0.66.0 is not tagged: the local gate fails 22 screenshot tests that CI passes

The version, changelog and README for 0.66.0 are on main (PR #144, baselines PR #145), and the CI `check` run on
3409d8b passed. `just release 0.66.0 push` needs a gate pass record, and `just q-check` on a development machine
failed twice on 2026-12-07 in the `phone-width` stage with 22 failures:

- `e2e/pins-phone.spec.ts`: 360 px and 768 px, light and dark (4);
- `e2e/shell-matrix.spec.ts`: the 320 and 390 px shots, and most dark ones (15);
- `e2e/visual.spec.ts`: `form-fields filled variants`, light, dark and uk (3).

## Cause of the difference from CI (found 2026-12-09)

A font package, not the browser build. The CI image has `fonts-liberation`, so Chromium draws `Roboto, sans-serif` in
Liberation Sans, and the baselines hold that font. Without the package it draws DejaVu Sans (`fc-match sans-serif` says
DejaVu either way, which hid this). `pins-phone` and `shell-matrix` pin no font; the "filled variants" shots pin DejaVu
only during the shot and measure their clip before it.

Reproduced on a machine without the package: the same 22 failures. With only that package added (CI's version, through
`FONTCONFIG_FILE`) they pass, with no baseline or threshold change. Not checked on the machine of 2026-12-07.

The package is now in `needs.yaml` and the CI browser jobs, and `e2e/baseline-font.ts` names it when it is missing. A
development machine without it needs:

```bash
sudo apt-get install -y --no-install-recommends fonts-liberation
```

## Left to do

- Tag 0.66.0. The gate changed since: `just q-check` runs only the smoke and path-mapped specs, and `just release` also
  accepts a green full CI suite of the exact commit.
- Separately, `tests/a11ySweep.test.ts` hit its 5 s timeout once under load (collapsible, then two "Axe is already
  running").

## Done when

- `v0.66.0` is tagged on a main commit with a green `check` run and a recorded gate pass.
- `just q-check` passes here, or the difference from CI is written down with its cause.
