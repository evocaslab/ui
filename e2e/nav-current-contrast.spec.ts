// B-270102-shell-current-menu-entry-in-main-colour: the current menu entry is coloured with the theme's primary role
// (`--ui-primary` fill with `--ui-on-primary` text). jsdom cannot compute colour contrast, so this runs in a real
// browser and checks axe `color-contrast` on `.ui-nav__link[aria-current="page"]` (including its icon in a coloured
// group and its badge) for every preset and for custom theme colours.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { themeColors } from "../src/theme/themePanelState";
import { THEME_PANEL_VARS, THEME_PRESETS, type ThemePreset } from "../src/theme/themePresets";
import { openStyled } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const CURRENT = '.ui-nav__link[aria-current="page"]';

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

async function applyTheme(page: Page, preset: ThemePreset, custom: { background?: string; foreground?: string; accent?: string } = {}): Promise<void> {
  const colors = themeColors({ preset: preset.id, background: custom.background ?? "", foreground: custom.foreground ?? "", accent: custom.accent ?? "" }, preset);
  const vars: Record<string, string> = {
    [THEME_PANEL_VARS.paper]: colors.paper,
    [THEME_PANEL_VARS.surface]: colors.surface,
    [THEME_PANEL_VARS.ink]: colors.ink,
    [THEME_PANEL_VARS.muted]: colors.muted,
    [THEME_PANEL_VARS.border]: colors.border,
    [THEME_PANEL_VARS.accent]: colors.accent,
    [THEME_PANEL_VARS.fill]: colors.accent,
    [THEME_PANEL_VARS.onAccent]: colors.onAccent,
  };
  await page.evaluate(
    ({ mode, entries }) => {
      const root = document.documentElement;
      root.setAttribute("data-theme", mode);
      root.style.colorScheme = mode;
      for (const [name, value] of entries) root.style.setProperty(name, value);
    },
    { mode: preset.mode, entries: Object.entries(vars) },
  );
}

for (const preset of THEME_PRESETS) {
  test(`current menu entry passes contrast in preset "${preset.id}"`, async ({ page }) => {
    await openStyled(page, "/#/nav");
    await applyTheme(page, preset);
    await expect(page.locator(CURRENT)).toBeVisible();
    expect(await contrastViolations(page, CURRENT)).toEqual([]);
  });
}

test("current menu entry passes contrast with custom light and dark theme colours and on hover", async ({ page }) => {
  const light = THEME_PRESETS.find((preset) => preset.mode === "light") ?? THEME_PRESETS[0];
  const dark = THEME_PRESETS.find((preset) => preset.mode === "dark") ?? THEME_PRESETS[0];
  if (light === undefined || dark === undefined) throw new Error("missing preset");

  await openStyled(page, "/#/nav");
  await applyTheme(page, light, { background: "#FFFDF5", foreground: "#1A1A1A", accent: "#005A9C" });
  const current = page.locator(CURRENT);
  await current.hover();
  expect(await contrastViolations(page, CURRENT)).toEqual([]);

  await applyTheme(page, dark, { background: "#101418", foreground: "#F5F7FA", accent: "#FACC15" });
  await current.hover();
  expect(await contrastViolations(page, CURRENT)).toEqual([]);
});
