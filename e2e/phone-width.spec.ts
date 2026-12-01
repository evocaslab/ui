// HQ practices/web-ux.md, "No horizontal page scroll on a phone": every demo page, at 360 and 412 px, light and dark,
// must fit the viewport. jsdom has no layout, so this is where the components' phone layout is measured.
import { expect, test, type Page } from "@playwright/test";

import { pages } from "../demo/registry";
import { guides } from "../demo/site";
import { openStyled, root, switchToDark } from "./styled";

const widths = [360, 412];
const themes = ["light", "dark"] as const;

// A failing run keeps its trace: the network tab shows the stylesheet request (B-261126-phone-width-unstyled-root-flaky).
test.use({ trace: "retain-on-failure" });

const measure = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** How far the page is wider than the viewport once it has settled (a loaded machine paints transitions late, so a
 * reading is repeated until it is 0 or the time is up; a real overflow never settles). */
async function overflow(page: Page): Promise<number> {
  await page.waitForLoadState("networkidle");
  // Settled means: fonts loaded and Vuetify's stylesheet applied (an unstyled page is far wider than the viewport,
  // which is what the one 543 px reading at 412 px was). Waiting on state, not on a fixed time.
  await page.evaluate(() => document.fonts.ready);
  // A locator, not `querySelector(...) ?? document.body`: with no app root in the DOM that fallback read the body's
  // `block` and looked like an unstyled root (the 1-in-500 flake). This waits for the root itself and says which it is.
  await expect(root(page)).toHaveCSS("display", "flex");
  await expect.poll(() => measure(page), { timeout: 15_000 }).toBeLessThanOrEqual(0).catch(() => undefined);
  return measure(page);
}

for (const width of widths) {
  for (const theme of themes) {
    test.describe(`${String(width)} px, ${theme}`, () => {
      test.use({ viewport: { width, height: 800 }, colorScheme: theme });

      for (const slug of ["", "no-such-page", ...guides.map((entry) => entry.slug), ...pages.map((entry) => entry.slug)]) {
        test(`${slug} fits the viewport`, async ({ page }) => {
          await openStyled(page, `/#/${slug}`);
          if (theme === "dark") await switchToDark(page);
          expect(await overflow(page), `demo page ${slug} is wider than ${String(width)} px`).toBeLessThanOrEqual(0);
        });
      }
    });
  }
}

// The smallest phone (320 px): a signed-in shell must fit; the bar's 12 px column gap once pushed the user menu 14 px
// past the edge (B-261126-ui-shell-bar-320). The demo's frame scrolls on its own inside a clipping card, so the test
// moves it to the top of the body with no clipping, as an app's shell is, and makes its page action an icon button as
// an app's is on a phone. The bar then holds the menu button, brand, a 44 px action, search, a status tool and the
// user menu: 31 px too wide with the 12 px gaps, it fits with the narrow-phone gaps.
for (const theme of themes) {
  test.describe(`320 px, ${theme}`, () => {
    test.use({ viewport: { width: 320, height: 800 }, colorScheme: theme });

    test("a signed-in app-shell fits the viewport", async ({ page }) => {
      await openStyled(page, "/#/app-shell");
      if (theme === "dark") await switchToDark(page);
      await expect(page.locator(".shell-frame .ui-shell__tools .ui-usermenu")).toBeVisible();
      await expect(page.locator(".shell-frame .ui-shell__tools [role=status]")).toBeVisible();
      await page.locator(".shell-frame").evaluate((frame) => {
        frame.style.cssText = "--ui-shell-h: 30rem";
        document.body.prepend(frame);
        const action = frame.querySelector(".ui-shell__actions .ui-btn");
        if (action === null) throw new Error("the demo bar has no page action");
        action.textContent = "?";
        action.setAttribute("aria-label", "Help");
      });
      expect(await overflow(page), "a signed-in app-shell is wider than 320 px").toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
  });
}

// The check must be able to fail: a block 2000 px wide in the page must be caught.
test("catches a deliberately wide block", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openStyled(page, "/");
  await page.evaluate(() => {
    const wide = document.createElement("div");
    wide.style.cssText = "width:2000px;height:10px";
    document.querySelector(".v-main")?.appendChild(wide);
  });
  expect(await overflow(page)).toBeGreaterThan(0);
});
