// The whole list toolbar in a busy, realistic state, at desktop, tablet and phone width, light and dark
// (R-2612232342-4938): which zones are told apart and how tall the panel is shows only in the full picture.
// `long` is eight filters with three holding a value, `views` a saved view applied and then changed.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { fontPin } from "./pin";
import { openStyled, switchToDark } from "./styled";

const SIZES = { desktop: { width: 1440, height: 900 }, tablet: { width: 820, height: 1100 }, phone: { width: 390, height: 844 } } as const;

async function long(page: Page, bar: Locator): Promise<void> {
  await page.getByRole("checkbox", { name: /long filter set/u }).check();
  const pop = bar.getByTestId("filters-pop");
  await pop.locator("summary").first().click();
  for (const [label, value] of [["Status", "open"], ["Owner", "ann"], ["Team", "platform"]] as const) {
    await pop.getByRole("textbox", { name: label }).fill(value);
  }
  // Escape, not the button: on a phone the open sheet's backdrop covers it.
  await page.keyboard.press("Escape");
}

async function views(page: Page, bar: Locator): Promise<void> {
  const more = bar.locator("[data-toolbar-more]");
  const phone = await more.isVisible();
  if (phone) await more.click();
  const menu = bar.locator("details.ui-views");
  await menu.locator("summary").first().click();
  await menu.getByRole("button", { name: "Save current view" }).click();
  await menu.getByRole("textbox").fill("My open tasks");
  await menu.locator('button[type="submit"]').click();
  await menu.getByRole("button", { name: "My open tasks", exact: true }).click();
  await menu.locator("summary").first().click();
  const pop = bar.getByTestId("filters-pop");
  await pop.locator("summary").first().click();
  await pop.getByRole("checkbox", { name: "doing" }).check();
  await page.keyboard.press("Escape");
  if (phone) await more.click();
  await page.locator("body").click({ position: { x: 1, y: 1 } });
}

const STATES = [
  { name: "long", url: "/#/list-toolbar-parts", set: long },
  { name: "views", url: "/#/list-views", set: views },
] as const;

for (const scheme of ["light", "dark"] as const) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const state of STATES) {
      test.describe(`toolbar panel ${state.name}, ${size}, ${scheme}`, () => {
        // No retry: a retry would compare against the baseline the failed first run just wrote.
        test.describe.configure({ retries: 0 });
        test.use({ viewport, colorScheme: scheme, locale: "en", timezoneId: "UTC" });

        test("matches the baseline", async ({ page }) => {
          await openStyled(page, state.url);
          if (scheme === "dark") await switchToDark(page);
          await page.waitForLoadState("networkidle");
          await page.addStyleTag({ path: fontPin });
          await page.evaluate(async () => document.fonts.ready.then(() => undefined));
          const bar = page.locator(".ui-list__toolbar").first();
          await state.set(page, bar);
          await page.evaluate(() => {
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          });
          await page.mouse.move(0, 0);
          await expect(bar).toHaveScreenshot(`toolbar-panel-${state.name}-${size}-${scheme}.png`, {
            animations: "disabled",
            caret: "hide",
            maxDiffPixelRatio: 0.01,
            stylePath: fontPin,
          });
        });
      });
    }
  }
}
