// Shell v2 slice 8 (B-261204-shell-v2-demo-and-release): the demo shell page at the four widths of the design note's
// bands (320, 390 phone; 768 tablet; 1280 desktop), light and dark, in each menu mode the width allows, and with the
// menu on the end side. A committed screenshot per cell; regenerate with `pnpm e2e:update` and review the PNG diff.
import { expect, test, type Page } from "@playwright/test";

import { openStyled, pickDarkTheme } from "./styled";

const NOW = new Date("2026-11-01T10:00:00Z");
const widths = [320, 390, 768, 1280] as const;
const fontPin = "e2e/visual.css";

async function settle(page: Page, theme: "light" | "dark"): Promise<void> {
  await page.clock.install({ time: NOW });
  await openStyled(page, "/#/app-shell");
  if (theme === "dark") {
    await pickDarkTheme(page);
    await expect(page.locator(".v-theme--dark").first()).toBeAttached();
  }
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  });
}

async function shoot(page: Page, name: string): Promise<void> {
  await expect(page.locator(".shell-frame")).toHaveScreenshot(`${name}.png`, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: 0.01,
    mask: [page.locator(".build-stamp")],
    stylePath: fontPin,
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const width of widths) {
    test.describe(`shell matrix ${width}, ${theme}`, () => {
      test.use({ viewport: { width, height: 900 }, colorScheme: theme, timezoneId: "UTC" });

      test("default menu", async ({ page }) => {
        await settle(page, theme);
        await shoot(page, `shell-${width}-default-${theme}`);
      });

      test("menu on the end side", async ({ page }) => {
        await settle(page, theme);
        await page.getByTestId("demo-shell-side").selectOption("end");
        await expect(page.locator(".ui-shell")).toHaveClass(/ui-shell--end/);
        await shoot(page, `shell-${width}-end-${theme}`);
      });

      for (const mode of ["compact", "hover", "hidden"] as const) {
        test(`${mode} mode`, async ({ page }) => {
          await settle(page, theme);
          await page.getByTestId("demo-shell-mode").selectOption(mode);
          await shoot(page, `shell-${width}-${mode}-${theme}`);
        });
      }
    });
  }
}
