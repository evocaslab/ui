import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { AA_TEXT, contrastRatio, UI_CONTRAST_DEFAULT } from "../src/theme/themeColors";
import { declarations } from "./tokenColors";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");

interface KitTokens {
  name: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}

const brandBridge = read("src/brand.css");
const vuetifyBridge = read("src/vuetify.css");
const brandforgeTokens = read("brand/generated/tokens.css");

function extractBlock(css: string, marker: string): Record<string, string> {
  const at = css.indexOf(marker);
  if (at < 0) throw new Error(`Missing block: ${marker}`);
  const end = css.indexOf("\n}", at);
  return Object.fromEntries(declarations(css.slice(at, end)));
}

/** Resolve a Brandforge kit through `src/brand.css` into `--ui-*` tokens. */
function applyBrandBridge(source: Record<string, string>, bridgeCss: string): Record<string, string> {
  const bridge = declarations(bridgeCss);
  const out: Record<string, string> = {};
  for (const [uiVar, expr] of bridge) {
    // The first variable a value reads is the kit's own role; what follows is the fallback.
    const match = /^var\((--[\w-]+)[,)]/u.exec(expr);
    if (match !== null && match[1] !== undefined && source[match[1]] !== undefined) {
      out[uiVar] = source[match[1]] ?? "";
    }
  }
  return out;
}

const AMBER_KIT: KitTokens = {
  name: "Amber Studio (brand/generated/tokens.css)",
  light: extractBlock(brandforgeTokens, ":root {"),
  // Fonts are declared once in :root; the dark block overrides colours only, as the cascade applies it.
  dark: { ...extractBlock(brandforgeTokens, ":root {"), ...extractBlock(brandforgeTokens, ':root[data-theme="dark"] {') },
};

const FJORD_KIT: KitTokens = {
  name: "Fjord Teal",
  light: {
    "--color-paper": "#F3F7F8",
    "--color-surface": "#FFFFFF",
    "--color-surface-sunken": "#DCE7EA",
    "--color-ink": "#102026",
    "--color-muted": "#455C66",
    "--color-border-strong": "#5E7984",
    "--color-primary": "#0B6E75",
    "--color-on-primary": "#FFFFFF",
    "--color-primary-text": "#08575D",
    "--color-focus": "#0B242B",
    "--font-display": "Inter, system-ui, sans-serif",
    "--font-body": "Inter, system-ui, sans-serif",
  },
  dark: {
    "--color-paper": "#0D1518",
    "--color-surface": "#152227",
    "--color-surface-sunken": "#1F3239",
    "--color-ink": "#E6F1F4",
    "--color-muted": "#A3BAC2",
    "--color-border-strong": "#73919C",
    "--color-primary": "#5DD6DF",
    "--color-on-primary": "#05272A",
    "--color-primary-text": "#8FE5EB",
    "--color-focus": "#E6F1F4",
    "--font-display": "Inter, system-ui, sans-serif",
    "--font-body": "Inter, system-ui, sans-serif",
  },
};

describe("Brandforge and Vuetify CSS bridges", () => {
  it("maps every --color-* and --font-* variable from brand/generated/tokens.css in src/brand.css", () => {
    const bridge = declarations(brandBridge);
    const sourceVars = Object.keys(AMBER_KIT.light).filter((name) => name.startsWith("--color-") || name.startsWith("--font-"));
    expect(sourceVars.length).toBeGreaterThanOrEqual(12);
    for (const name of sourceVars) {
      // A role may carry a fallback (`var(--color-surface, ...)`), so look for the read, not the whole value.
      expect([...bridge.values()].join("\n"), name).toMatch(new RegExp(`var\\(${name}[,)]`, "u"));
    }
  });

  it("maps the shared --ui-field-* and core --ui-* variables to Vuetify theme channels in src/vuetify.css", () => {
    const bridge = declarations(vuetifyBridge);
    for (const name of ["--ui-field-bg", "--ui-field-fg", "--ui-field-error", "--ui-paper", "--ui-surface", "--ui-ink", "--ui-primary", "--ui-on-primary"]) {
      expect(bridge.get(name), name).toContain("--v-theme-");
    }
  });

  it.each([AMBER_KIT, FJORD_KIT])("passes WCAG AA contrast in light and dark for $name through brand.css", (kit) => {
    for (const mode of ["light", "dark"] as const) {
      const ui = applyBrandBridge(kit[mode], brandBridge);
      const backgrounds = ["--ui-paper", "--ui-surface", "--ui-surface-sunken"];
      for (const bg of backgrounds) {
        for (const text of ["--ui-ink", "--ui-muted", "--ui-primary-text"]) {
          expect(contrastRatio(ui[text] ?? "", ui[bg] ?? ""), `${kit.name} ${mode} ${text} on ${bg}`).toBeGreaterThanOrEqual(AA_TEXT);
        }
        for (const part of ["--ui-border-strong", "--ui-focus", "--ui-primary"]) {
          expect(contrastRatio(ui[part] ?? "", ui[bg] ?? ""), `${kit.name} ${mode} ${part} on ${bg}`).toBeGreaterThanOrEqual(UI_CONTRAST_DEFAULT);
        }
      }
      expect(contrastRatio(ui["--ui-on-primary"] ?? "", ui["--ui-primary"] ?? ""), `${kit.name} ${mode} on-primary`).toBeGreaterThanOrEqual(AA_TEXT);
      expect(ui["--ui-font-body"]).toBeTruthy();
      expect(ui["--ui-font-display"]).toBeTruthy();
    }
  });
});
