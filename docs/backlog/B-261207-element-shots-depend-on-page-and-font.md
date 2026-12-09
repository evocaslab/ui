---
id: B-261207-element-shots-depend-on-page-and-font
status: todo
requested: 2026-12-07
area: quality
repo: evocaslab/ui
priority: 10
size: s
---

# Element screenshots break on text added above them, and cannot be rebuilt off CI

Main stayed red after the "Sections of this page" list landed (B-261206-ui-main-red-toolbar-baseline). Browser shards
run only after a merge, so nothing stopped it before.

- `e2e/shell-matrix.spec.ts` and `e2e/pins-phone.spec.ts` shoot an element of a demo page. Anything above it that moves
  it by a fraction of a pixel (here `.6875` to `.4375`) shifts its rows by one and fails the 1 % threshold.
- Neither spec pins its font (`e2e/visual.css` does for `visual.spec.ts`), so a developer machine without the runner's
  fonts cannot reproduce or regenerate these baselines. The fix took CI's `*-actual.png` files from the run artifacts.
  Since 2026-12-09 the font they need is known and declared (`fonts-liberation`, checked by `e2e/baseline-font.ts`);
  they still pin none. The "filled variants" shots of `visual.spec.ts` need it too, because their clip is measured
  before `stylePath` applies: a pin put on before measuring would end that, with new baselines.

## Done when

- The element shots do not change when content is added above the shot element (for example the element is moved to a
  whole-pixel position before the shot), shown by a run with an extra paragraph above it.
- Both specs render with a pinned font, so the same baselines pass locally and on CI; thresholds are not raised.
- The "Component notes" in `AGENTS.md` say to run these two specs after a change to `demo/src/DemoPage.vue`.
