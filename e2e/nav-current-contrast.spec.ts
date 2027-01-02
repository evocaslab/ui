// B-270102-shell-current-menu-entry-in-main-colour: the current menu entry is coloured with the theme's primary role
// (`--ui-primary` fill with `--ui-on-primary` text). jsdom cannot compute colour contrast, so this runs in a real
// browser and checks axe `color-contrast` on `.ui-nav__link[aria-current="page"]` (including its icon in a coloured
// group and its badge) for every preset and for custom theme colours.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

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

const navCss = readFileSync(resolve(process.cwd(), "src/nav/nav.css"), "utf8").replace(/^@import[^;]*;\s*/u, "");

function parseRgb(value: string): [number, number, number] {
  const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/u.exec(value);
  if (match === null) throw new Error(`unexpected colour: ${value}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number): number => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(first: string, second: string): number {
  const a = luminance(parseRgb(first));
  const b = luminance(parseRgb(second));
  const [light, dark] = a >= b ? [a, b] : [b, a];
  return (light + 0.05) / (dark + 0.05);
}

async function mountCurrentNavLink(page: Page, css: "none" | "focus", theme: "light" | "dark"): Promise<void> {
  await page.goto(`/vuetify-fields.html?css=${css}&theme=${theme}`);
  await page.addStyleTag({ content: navCss });
  await page.evaluate(() => {
    const host = document.querySelector(".v-main") ?? document.body;
    const before = document.createElement("button");
    before.type = "button";
    before.id = "nav-focus-before";
    before.textContent = "Before";
    const nav = document.createElement("nav");
    nav.className = "ui-nav";
    nav.innerHTML = '<ul class="ui-nav__list"><li><a class="ui-nav__link" aria-current="page" href="#home"><span class="ui-nav__label">Home</span></a></li></ul>';
    host.prepend(nav);
    host.prepend(before);
  });
  await page.locator("#nav-focus-before").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(CURRENT)).toBeFocused();
}

for (const css of ["none", "focus"] as const) {
  for (const theme of ["light", "dark"] as const) {
    const setup = css === "none" ? "vuetify.css only" : "vuetify.css + focus.css";
    test(`focused current menu entry outline has >= 3:1 contrast (${setup}, ${theme})`, async ({ page }) => {
      await mountCurrentNavLink(page, css, theme);
      const measured = await page.locator(CURRENT).evaluate((element) => {
        const style = getComputedStyle(element);
        let node: HTMLElement | null = element.parentElement;
        let bg = getComputedStyle(document.body).backgroundColor;
        while (node !== null) {
          const color = getComputedStyle(node).backgroundColor;
          if (color !== "transparent" && color !== "rgba(0, 0, 0, 0)") {
            bg = color;
            break;
          }
          node = node.parentElement;
        }
        return {
          outlineColor: style.outlineColor,
          outlineStyle: style.outlineStyle,
          outlineWidth: Number.parseFloat(style.outlineWidth),
          outlineOffset: Number.parseFloat(style.outlineOffset),
          bg,
        };
      });
      expect(measured.outlineStyle).not.toBe("none");
      expect(measured.outlineWidth).toBeGreaterThanOrEqual(2);
      expect(measured.outlineOffset).toBeGreaterThan(0);
      expect(contrastRatio(measured.outlineColor, measured.bg)).toBeGreaterThanOrEqual(3);
    });
  }

  const setup = css === "none" ? "vuetify.css only" : "vuetify.css + focus.css";
  test(`app --color-focus and --focus-ring still apply to current menu entry (${setup})`, async ({ page }) => {
    await mountCurrentNavLink(page, css, "light");
    await page.addStyleTag({ content: ":root { --color-focus: rgb(180, 20, 120); }" });
    await expect(page.locator(CURRENT)).toHaveCSS("outline-color", "rgb(180, 20, 120)");

    await page.addStyleTag({ content: ":root { --focus-ring: 3px dashed rgb(20, 120, 40); }" });
    await expect(page.locator(CURRENT)).toHaveCSS("outline-style", "dashed");
    await expect(page.locator(CURRENT)).toHaveCSS("outline-width", "3px");
    await expect(page.locator(CURRENT)).toHaveCSS("outline-color", "rgb(20, 120, 40)");
  });
}
