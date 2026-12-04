// B-261129-docs-code-highlight: the example sources are highlighted at build time (demo/highlight.ts), and the token
// colours must meet WCAG AA on the code block in light and dark. jsdom computes no colours, so this runs axe with only
// `color-contrast` in a real browser, on a component page and on Getting started. The copy button still copies plain text.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { openStyled, switchToDark } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

/** Axe colour-contrast only, inside every code block. */
async function contrastViolations(page: Page): Promise<string[]> {
  // A colour still fading after the theme switch reads as low contrast: let the running transitions end first.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run({ include: [[".code-block"]] }, { runOnly: { type: "rule", values: ["color-contrast"] } })).violations;
  });
  return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")} <${node.html.slice(0, 90)}>`));
}

const PAGES = ["/#/accordion", "/#/getting-started"] as const;

for (const url of PAGES) {
  for (const theme of ["light", "dark"] as const) {
    test(`highlighted code on ${url} passes contrast: ${theme}`, async ({ page }) => {
      await openStyled(page, url);
      if (theme === "dark") await switchToDark(page);
      const tokens = page.locator(".code-block .snippet code span[style*='--sh-token']");
      // At least one token colour is really in use, so a build that lost the highlighting cannot pass by having none.
      await expect(tokens.first()).toBeVisible();
      expect(await contrastViolations(page)).toEqual([]);
    });
  }
}

test("the canary: a token colour below 4.5:1 is reported", async ({ page }) => {
  await openStyled(page, PAGES[0]);
  await page.addStyleTag({ content: ".snippet { --sh-token-keyword: #c8c8c8 !important; }" });
  await expect(page.locator(".code-block .snippet code span").first()).toBeVisible();
  expect((await contrastViolations(page)).length).toBeGreaterThan(0);
});

test.describe("forced colours", () => {
  test.use({ forcedColors: "active" });

  test("code stays readable: every token takes the system text colour", async ({ page }) => {
    await openStyled(page, PAGES[0]);
    const snippet = page.locator(".code-block .snippet").first();
    const text = await snippet.evaluate((element) => getComputedStyle(element).color);
    const colours = await snippet.locator("code span").evaluateAll((spans) => [...new Set(spans.map((span) => getComputedStyle(span).color))]);
    expect(colours).toEqual([text]);
  });
});

test("the copy button copies the plain source, not markup", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openStyled(page, PAGES[1]);
  const block = page.locator(".code-block").nth(1);
  const shown = (await block.locator("code").innerText()).trim();
  await block.getByRole("button").click();
  const copied = await page.evaluate(async () => navigator.clipboard.readText());
  expect(copied).toBe(shown);
  expect(copied).not.toContain("<span");
});
