// HQ practices/accessibility.md: axe runs on every demo page in a real browser, in light and dark. jsdom has no layout
// or computed colour, so contrast and focus-order rules only work here. Each exception below carries a reason.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { pickDarkTheme } from "./styled";

import { pages } from "../demo/registry";
import { guides } from "../demo/site";

const themes = ["light", "dark"] as const;
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** Rules switched off for the demo pages, each with the reason (an empty record means none). */
const EXCEPTIONS: Record<string, string> = {};

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

/** Run axe in the page (the library the unit tests use, so both tiers judge by the same rules). */
async function violations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async (disabled) => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    const rules = Object.fromEntries(disabled.map((id) => [id, { enabled: false }]));
    return (await axe.run(document, { rules })).violations;
  }, Object.keys(EXCEPTIONS));
  return found.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(" ")} <${node.html.slice(0, 90)}>`).join(" | ")}`,
  );
}

/** How many axe readings a page gets before its report counts (a real violation is in every one of them). */
const READINGS = 3;

/**
 * Axe on a settled page. A colour still fading after the theme switch reads as low contrast, so first wait for the
 * running CSS transitions to end, then read again while a reading still finds something. The bound is
 * a number of readings, not wall time: under a loaded machine one axe run alone can take longer than a 5 s poll window
 * (B-261127-axe-dark-poll-timeout-under-load), and the test's own timeout still caps the whole.
 */
async function settledViolations(page: Page): Promise<string[]> {
  let found: string[] = [];
  for (let reading = 0; reading < READINGS; reading += 1) {
    // Only transitions: an infinite animation (a spinner) never finishes.
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition)
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
    );
    found = await violations(page);
    if (found.length === 0) {
      break;
    }
  }
  return found;
}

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
