// HQ practices/accessibility.md: axe runs on every demo page in a real browser, in light and dark. jsdom has no layout
// or computed colour, so contrast and focus-order rules only work here. Each exception below carries a reason.
import { expect, test } from "@playwright/test";

import { settledViolations, violations } from "./axeRun";
import { pickDarkTheme } from "./styled";

import { pages } from "../demo/registry";
import { guides } from "../demo/site";

const themes = ["light", "dark"] as const;

for (const theme of themes) {
  test.describe(`axe, ${theme}`, () => {
    test.use({ viewport: { width: 1280, height: 900 }, colorScheme: theme });

    for (const slug of ["", ...guides.map((entry) => entry.slug), ...pages.map((entry) => entry.slug)]) {
      test(`${slug || "home"} has no violations`, async ({ page }) => {
        await page.goto(`/#/${slug}`);
        await expect(page.locator(".v-main")).toBeVisible();
        if (theme === "dark") {
          await pickDarkTheme(page);
          await expect(page.locator(".v-theme--dark").first()).toBeAttached();
        }
        await page.waitForLoadState("networkidle");
        expect(await settledViolations(page)).toEqual([]);
      });
    }
  });
}

// The check must be able to fail: an image without alt text in the page must be reported.
test("catches a deliberately inaccessible element", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".v-main")).toBeVisible();
  await page.evaluate(() => {
    const image = document.createElement("img");
    image.src = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
    document.querySelector(".v-main")?.appendChild(image);
  });
  expect((await violations(page)).join("\n")).toContain("image-alt");
});
