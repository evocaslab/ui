// HQ practices/testing.md, visual baselines: every demo page is compared with a committed screenshot of its first screen
// in light, dark and the `uk` locale. A change that moves pixels fails here; if it is intended, regenerate with
// `pnpm e2e:update` and review the PNG diff in the same commit (Linux + Chromium only: fonts and rasterising differ
// elsewhere, so the snapshot name carries no platform and CI/dev run the one browser the repo pins).
//
// The demo pages mostly hold no Ukrainian text of their own (components take their texts from the locale, and the
// demo does not switch the app language), so the `uk` pass renders the same pages with the browser locale `uk-UA`: it
// covers what follows the locale (dates, numbers, `<html lang>`, locale pickers). Long Ukrainian labels are covered
// by the three dialogs of the "long labels" example on the dialogs page, each shot open in the `uk` pass.
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

import { pages } from "../demo/registry";
import { guides } from "../demo/site";
import { openStyled, switchToDark } from "./styled";

// A failing run keeps its trace next to the diff image: "dark › user-menu" once differed by 5 % under gate load and
// passed every rerun, with nothing left to name the cause (B-261126-visual-dark-user-menu-flaky).
test.use({ trace: "retain-on-failure" });

const fontPin = resolve(process.cwd(), "e2e/visual.css");

const variants = [
  { name: "light", colorScheme: "light", locale: "en-US" },
  { name: "dark", colorScheme: "dark", locale: "en-US" },
  { name: "uk", colorScheme: "light", locale: "uk-UA" },
] as const;

// A fixed "now" keeps relative times and dates identical between runs.
const NOW = new Date("2026-11-01T10:00:00Z");

for (const variant of variants) {
  test.describe(`visual, ${variant.name}`, () => {
    test.use({
      viewport: { width: 800, height: 560 },
      colorScheme: variant.colorScheme,
      locale: variant.locale,
      timezoneId: "UTC",
    });

    for (const slug of ["", ...guides.map((entry) => entry.slug), ...pages.map((entry) => entry.slug)]) {
      test(`${slug || "home"} matches the baseline`, async ({ page }) => {
        await page.clock.install({ time: NOW });
        // Styled root and, for dark, the dark background painted: a class or a visible `.v-main` alone can come first.
        await openStyled(page, `/#/${slug}`);
        if (variant.name === "dark") await switchToDark(page);
        await page.waitForLoadState("networkidle");
        // A web font (the icon font) still loading is a stable, text-sized diff that the screenshot retries cannot
        // wait out (B-261126-visual-dark-user-menu-flaky).
        await page.evaluate(() => document.fonts.ready);
        // `networkidle` does not wait for decoding: under gate load the TOTP page's QR (`data:` SVG) was shot blank.
        await page.evaluate(async () => {
          await Promise.all(Array.from(document.images, (image) => image.decode()));
        });
        // A component that focuses its first field on mount (UiAuthCard on form-dialogs) scrolls the page by an
        // amount that differs by a pixel between machines (the first CI run on GitHub-hosted runners): shoot the top.
        await page.evaluate(() => {
          window.scrollTo({ top: 0, behavior: "instant" });
        });
        // The first screen only (not the full page): full-height shots of 47 pages x 3 variants were 26 MB.
        await expect(page).toHaveScreenshot(`${slug || "home"}-${variant.name}.png`, {
          animations: "disabled",
          caret: "hide",
          // Anti-aliasing and sub-pixel text differ by a few pixels between runs and machine loads; 1 % of the
          // content stays far below any real layout or colour change.
          maxDiffPixelRatio: 0.01,
          // The build stamp changes with every commit (it sits in the drawer, outside `.v-main`, but is masked should
          // the layout move it in); dates and relative times are fixed by the installed clock.
          // The changelog's entries change with every release and every Unreleased line: only its frame is compared.
          mask: [page.locator(".build-stamp"), page.locator(".changelog-version")],
          // One text font on every machine: see visual.css.
          stylePath: fontPin,
        });
      });
    }

    // The page shots stop above the filled fields (B-261127-filled-label-fg-followups): shoot them on their own, one
    // resting (empty), one floated (a value) and one invalid.
    test("form-fields filled variants match the baseline", async ({ page }) => {
      await page.clock.install({ time: NOW });
      // Tall enough that the filled fields are on the first screen: a clip outside the viewport is cut.
      await page.setViewportSize({ width: 800, height: 1400 });
      await openStyled(page, "/#/form-fields");
      if (variant.name === "dark") await switchToDark(page);
      const password = page.getByLabel("Filled password", { exact: true });
      await password.fill("hunter2-hunter2");
      await password.blur();
      // Not the field in the button row: it has its own box check (field-button-row.spec.ts).
      const filled = page.locator(".ui-field--filled:not(.ui-field-row *)");
      await expect(filled).toHaveCount(3);
      // The clip is measured in the pinned font: `stylePath` alone applies only during the shot.
      await page.addStyleTag({ path: fontPin });
      await page.evaluate(() => document.fonts.ready);
      const first = await filled.first().boundingBox();
      const last = await filled.last().boundingBox();
      if (first === null || last === null) throw new Error("filled fields not laid out");
      await expect(page).toHaveScreenshot(`form-fields-filled-${variant.name}.png`, {
        animations: "disabled",
        caret: "hide",
        maxDiffPixelRatio: 0.01,
        clip: { x: first.x - 8, y: first.y - 8, width: first.width + 16, height: last.y + last.height - first.y + 16 },
        stylePath: fontPin,
      });
    });

    if (variant.name !== "uk") {
      // The whole brand kit page, not only its first screen, on a desktop and a phone.
      for (const screen of [{ name: "desktop", width: 1280, height: 800 }, { name: "phone", width: 390, height: 844 }] as const) {
        test(`brand-kits whole page, ${screen.name}, matches the baseline`, async ({ page }) => {
          await page.clock.install({ time: NOW });
          await page.setViewportSize({ width: screen.width, height: screen.height });
          await openStyled(page, "/#/brand-kits");
          if (variant.name === "dark") await switchToDark(page);
          await page.waitForLoadState("networkidle");
          await page.evaluate(() => document.fonts.ready);
          await expect(page).toHaveScreenshot(`brand-kits-${screen.name}-${variant.name}.png`, {
            fullPage: true,
            animations: "disabled",
            caret: "hide",
            maxDiffPixelRatio: 0.01,
            stylePath: fontPin,
          });
        });
      }
    }

    if (variant.name === "uk") {
      // Ukrainian labels of about 35 characters on every title and action (`LongLabelDialogsExample.vue`).
      for (const opener of ["Confirm", "Form", "Details"]) {
        test(`dialogs with long Ukrainian labels, ${opener.toLowerCase()}, matches the baseline`, async ({ page }) => {
          await page.clock.install({ time: NOW });
          await page.goto("/#/dialogs");
          await page.getByRole("button", { name: `${opener} with long labels` }).click();
          // The card only: the page behind the overlay (its code sample) would tie the shot to unrelated demo edits.
          const card = page.getByRole("dialog").last().locator(".v-card").first();
          await expect(card).toBeVisible();
          await page.waitForLoadState("networkidle");
          await expect(card).toHaveScreenshot(`dialogs-long-labels-${opener.toLowerCase()}-uk.png`, {
            animations: "disabled",
            caret: "hide",
            maxDiffPixelRatio: 0.01,
            stylePath: fontPin,
          });
        });
      }
    }
  });
}
