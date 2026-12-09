// B-261127-field-vuetify-look: the filled field's label sits on the tinted box (`currentColor` 6 % over
// `--ui-field-bg`). With a muted `--ui-field-fg` (a mid gray on a light tinted surface, like Vuetify's `on-surface` at
// its default emphasis) the label must still pass axe colour-contrast, resting and floated. jsdom cannot compute
// colour contrast, so this runs in a real browser. B-261127-filled-label-fg-followups: the label follows
// `--ui-field-fg` (not the host's `color`), and the hint is not faded.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/**
 * #5f6368 on the 6 % tint of #f1f3f4 is about 5:1 at full strength, but under 4.5:1 once faded to 80 %. Only the
 * field's own variables are set: the label must take its colour from `--ui-field-fg` like the box does.
 */
const MUTED = ".ui-field--filled { --ui-field-fg: #5f6368; --ui-field-bg: #f1f3f4; }";

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

/** Axe colour-contrast only, inside `selector`. */
async function contrastViolations(page: Page, selector: string): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async (include) => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run({ include: [[include]] }, { runOnly: { type: "rule", values: ["color-contrast"] } })).violations;
  }, selector);
  return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")} <${node.html.slice(0, 90)}>`));
}

for (const [state, value] of [
  ["resting (empty)", ""],
  ["floated (with a value)", "+380 44 123 4567"],
] as const) {
  test(`filled field label on a tinted box with a muted text colour passes contrast: ${state}`, async ({ page }) => {
    await openStyled(page, "/#/form-fields");
    await page.addStyleTag({ content: MUTED });
    const field = page.locator(".ui-field--filled").first();
    const input = field.locator("input");
    await input.fill(value);
    await input.blur();
    if (value === "") await expect(field).not.toHaveClass(/\bui-field--floated\b/);
    else await expect(field).toHaveClass(/\bui-field--floated\b/);
    expect(await contrastViolations(page, ".ui-field--filled")).toEqual([]);
  });
}

test("filled field label takes the box's text colour from --ui-field-fg, not the host's colour", async ({ page }) => {
  await openStyled(page, "/#/form-fields");
  // A host colour far from the field's own: before the fix the label showed this red.
  await page.addStyleTag({ content: ".ui-field--filled { color: rgb(200, 0, 0); --ui-field-fg: rgb(95, 99, 104); }" });
  const field = page.locator(".ui-field--filled").first();
  const label = await field.locator(".ui-field__label").evaluate((element) => getComputedStyle(element).color);
  const box = await field.locator(".ui-field__box").evaluate((element) => getComputedStyle(element).color);
  expect(label).toBe("rgb(95, 99, 104)");
  expect(label).toBe(box);
});

test("field hint in a muted text colour passes contrast (no fading)", async ({ page }) => {
  await openStyled(page, "/#/form-fields");
  // #6b6b6b on white is about 5.3:1; faded to 80 % it drops to about 3.5:1.
  await page.addStyleTag({ content: ".ui-field__hint { color: #6b6b6b; background: #fff; }" });
  await expect(page.locator(".ui-field__hint").first()).toBeVisible();
  expect(await contrastViolations(page, ".ui-field__hint")).toEqual([]);
});
