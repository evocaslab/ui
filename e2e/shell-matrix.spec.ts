// The shell v2 matrix (B-261204-shell-v2-demo-and-release): the demo's frame at 320, 390, 768 and 1280 px in light and
// dark, with the menu on the start and on the end side, and at 1280 px in each of the four menu modes. The band comes
// from the window width (phone, tablet, desktop), so the viewport is the band switch. Each shot is the frame only.
import { expect, test, type Page } from "@playwright/test";

import { expectBaselineFont } from "./baseline-font";
import { fontPin, snapToPixel } from "./element-shot";
import { pickDarkTheme } from "./styled";

const NOW = new Date("2026-11-01T10:00:00Z");

interface Shot {
  readonly width: number;
  readonly mode: "full" | "compact" | "hover" | "hidden";
  readonly side: "start" | "end";
}

const shots: readonly Shot[] = [
  ...[320, 390, 768].flatMap((width) => (["start", "end"] as const).map((side) => ({ width, mode: "full" as const, side }))),
  ...(["full", "compact", "hover", "hidden"] as const).map((mode) => ({ width: 1280, mode, side: "start" as const })),
  { width: 1280, mode: "full", side: "end" },
];

async function open(page: Page, theme: "light" | "dark", shot: Shot): Promise<void> {
  await page.clock.install({ time: NOW });
  await page.goto("/#/app-shell");
  await expect(page.locator(".v-main")).toBeVisible();
  if (theme === "dark") {
    await pickDarkTheme(page);
    await expect(page.locator(".v-theme--dark").first()).toBeAttached();
  }
  await page.locator("[data-testid=demo-mode]").selectOption(shot.mode);
  await page.locator("[data-testid=demo-side]").selectOption(shot.side);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`shell matrix, ${theme}`, () => {
    test.use({ colorScheme: theme, reducedMotion: "reduce", timezoneId: "UTC", locale: "en-US" });

    for (const shot of shots) {
      const name = `${String(shot.width)}-${shot.mode}-${shot.side}`;
      test(`${name} matches the baseline`, async ({ page }) => {
        await page.setViewportSize({ width: shot.width, height: 900 });
        await open(page, theme, shot);
        const frame = page.locator(".shell-frame");
        const band = shot.width < 600 ? "phone" : shot.width < 1024 ? "tablet" : "desktop";
        // The band and the side are really applied, not only drawn.
        await expect(page.locator(".shell-frame .ui-shell")).toBeVisible();
        if (band === "desktop" && shot.mode !== "hidden") await expect(page.locator(".shell-frame .ui-shell__rail")).toBeVisible();
        if (band === "desktop" && shot.mode === "hidden") await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
        if (band !== "phone" && shot.mode !== "hidden") {
          const rail = await page.locator(".shell-frame .ui-shell__rail").boundingBox();
          const main = await page.locator(".shell-frame .ui-shell__main").boundingBox();
          expect(rail !== null && main !== null).toBe(true);
          if (rail !== null && main !== null) {
            expect(shot.side === "start" ? rail.x < main.x : rail.x > main.x).toBe(true);
          }
        }
        await expectBaselineFont(page);
        await snapToPixel(frame);
        await expect(frame).toHaveScreenshot(`shell-${name}-${theme}.png`, {
          animations: "disabled",
          caret: "hide",
          maxDiffPixelRatio: 0.01,
          mask: [page.locator(".build-stamp")],
          stylePath: fontPin,
        });
      });
    }
  });
}
