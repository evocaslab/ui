// HQ practices/accessibility.md (walk-through, rule 5): with `prefers-reduced-motion: reduce` nothing of the package
// moves. Every demo page is opened in a real browser with the setting on, and no element with a `ui-` class may keep
// a transition or animation longer than 10 ms (the usual `0.01ms` override passes). The unit tests read each
// stylesheet for its own rule; this catches a new transition that came without one, on any page.
// One exception: the busy spinner of UiActionButton keeps turning, slowed to exactly 3 s a turn
// (`--ui-motion-loop-spin-reduced`), because a still ring would not say that the work goes on.
import { expect, test } from "@playwright/test";

import { pages } from "../demo/registry";
import { guides } from "../demo/site";
import { openStyled } from "./styled";

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  for (const slug of ["", ...guides.map((entry) => entry.slug), ...pages.map((entry) => entry.slug)]) {
    test(`${slug || "home"}: no ui- element moves`, async ({ page }) => {
      await openStyled(page, `/#/${slug}`);
      expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
      const moving = await page.evaluate(() => {
        const seconds = (list: string): number =>
          Math.max(...list.split(",").map((value) => (value.trim().endsWith("ms") ? Number.parseFloat(value) / 1000 : Number.parseFloat(value))));
        const found: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>('[class*="ui-"]')) {
          const style = getComputedStyle(el);
          const transition = style.transitionProperty === "none" ? 0 : seconds(style.transitionDuration);
          const animation = style.animationName === "none" ? 0 : seconds(style.animationDuration);
          const slowedSpinner = el.classList.contains("ui-action__spinner") && animation === 3;
          if (transition > 0.01 || (animation > 0.01 && !slowedSpinner)) {
            const name = [...el.classList].find((c) => c.startsWith("ui-")) ?? el.tagName;
            found.push(`${name}: transition ${style.transitionDuration} (${style.transitionProperty}), animation ${style.animationDuration} (${style.animationName})`);
          }
        }
        return [...new Set(found)];
      });
      expect(moving).toEqual([]);
    });
  }
});
