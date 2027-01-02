// The text of every button stays readable (WCAG 1.4.3, 4.5:1) in each state, not only at rest: light, dark, every theme
// preset with every accent, and an app that changes only its own primary. The rules are read from the stylesheets, so the
// check and the look cannot drift. e2e/button-contrast.spec.ts checks the same hover in a real browser.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { AA_TEXT, contrastRatio } from "../src/theme/themeColors";
import { themeColors } from "../src/theme/themePanelState";
import { THEME_ACCENTS, THEME_PANEL_VARS, THEME_PRESETS } from "../src/theme/themePresets";
import { colour, lastValue, over } from "./cssColors";
import { themeTokens } from "./tokenColors";
import type { Theme } from "./tokenColors";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const THEMES: readonly Theme[] = ["light", "dark"];
const ON = ':not(:disabled, [aria-disabled="true"])';

interface Part {
  name: string;
  file: string;
  /** The rules in force at rest and under the pointer, the later ones win. */
  rest: readonly string[];
  hover: readonly string[];
}
const PARTS: readonly Part[] = [
  ...["src/actions.css", "src/static/site.css"].flatMap((file): Part[] => [
    { name: `plain (${file})`, file, rest: [".ui-action"], hover: [`.ui-action:hover${ON}`] },
    { name: `primary (${file})`, file, rest: [".ui-action", ".ui-action--primary"], hover: [`.ui-action:hover${ON}`, `.ui-action--primary:hover${ON}`] },
  ]),
  { name: "danger", file: "src/actions.css", rest: [".ui-action", ".ui-action--danger"], hover: [`.ui-action:hover${ON}`] },
  {
    name: "confirm answer",
    file: "src/nativeConfirm.css",
    rest: [".ui-nconfirm__actions .ui-nconfirm__confirm"],
    hover: [".ui-nconfirm__actions .ui-nconfirm__confirm:hover:not(:disabled, [aria-disabled=\"true\"])"],
  },
  { name: "next page", file: "src/static/pages.css", rest: [".ui-page__pager a.ui-page__pager-next"], hover: [".ui-page__pager a.ui-page__pager-next:hover"] },
];

/** The lowest text contrast of a part in one state, over the page, a card and a sunken area. */
function lowest(part: Part, state: "rest" | "hover", tokens: ReadonlyMap<string, string>, theme: Theme): number {
  const css = read(part.file);
  const value = (property: string): string | undefined =>
    [...part.rest, ...(state === "hover" ? part.hover : [])].flatMap((selector) => lastValue(css, selector, property) ?? []).at(-1);
  const all = new Map(tokens);
  if (!all.has("--ui-confirm-primary-bg")) all.set("--ui-confirm-primary-bg", "var(--ui-primary)").set("--ui-confirm-primary-fg", "var(--ui-on-primary)");
  const ink = colour("var(--ui-ink)", { tokens: all, theme });
  const text = value("color");
  const current = text === undefined || text === "inherit" ? ink : colour(text, { tokens: all, theme });
  const fill = colour(value("background") ?? "transparent", { tokens: all, theme, current });
  return Math.min(
    ...["paper", "surface", "surface-sunken"].map((name) => {
      const under = colour(`var(--ui-${name})`, { tokens: all, theme });
      return contrastRatio(over(current, under), over(fill, under));
    }),
  );
}

const css = read("src/tokens.css");
const STATES = ["rest", "hover"] as const;
const cases = PARTS.flatMap((part) => STATES.map((state) => [part.name, state, part] as const));

describe.each(THEMES)("button text in the %s theme", (theme) => {
  const base = themeTokens(css, theme);

  it("every state has its rule", () => {
    for (const part of PARTS) for (const selector of [...part.rest, ...part.hover]) expect(lastValue(read(part.file), selector, "background") ?? lastValue(read(part.file), selector, "color"), selector).toBeDefined();
  });

  it.each(cases)("%s, %s", (_name, state, part) => {
    expect(lowest(part, state, base, theme)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(cases)("%s, %s: every preset with every accent", (_name, state, part) => {
    for (const preset of THEME_PRESETS.filter((entry) => entry.mode === theme)) {
      for (const accent of ["", ...THEME_ACCENTS.map((entry) => entry[theme])]) {
        const colors = themeColors({ preset: preset.id, background: "", foreground: "", accent }, preset);
        const written = { ...colors, fill: colors.accent };
        const tokens = new Map(base);
        for (const [key, name] of Object.entries(THEME_PANEL_VARS)) tokens.set(name, written[key as keyof typeof THEME_PANEL_VARS]); // reason: the entries of that very record
        expect(lowest(part, state, tokens, theme), `${preset.id} ${accent}`).toBeGreaterThanOrEqual(AA_TEXT);
      }
    }
  });

  it.each([["#0b57d0", "#ffffff"], ["#ffd54f", "#3e2723"], ["#767676", "#ffffff"], ["#00695c", "#ffffff"]])("an app's own primary %s with %s on it", (primary, onPrimary) => {
    const tokens = new Map([...base, ["--ui-primary", primary], ["--ui-on-primary", onPrimary]]);
    for (const part of PARTS) for (const state of STATES) expect(lowest(part, state, tokens, theme), `${part.name} ${state}`).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
