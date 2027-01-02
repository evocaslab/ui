// Generated tokens (scripts/release/build_tokens.mjs): tokens.css and tokens.json come from one source, are current,
// and agree with each other and with the static layer's tokens; base.css reads only those tokens.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// @ts-expect-error reason: a plain Node script (.mjs) without types; it is the one writer of the files.
import { renderCss, renderJson, renderStaticCss } from "../scripts/release/build_tokens.mjs";
import { channelDistance, declarations, paint, themeTokens } from "./tokenColors";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const css = read("src/tokens.css");
const base = read("src/base.css");
const json = JSON.parse(read("src/tokens.json")) as {
  color: Record<"light" | "dark", Record<string, { $value: { hex: string } }>>;
  radius: Record<string, { $value: { value: number; unit: string } }>;
};

describe("tokens.css and tokens.json", () => {
  it("are current: regenerate with `just release-tokens`", () => {
    expect(css).toBe((renderCss as () => string)());
    expect(read("src/tokens.json")).toBe((renderJson as () => string)());
    expect(read("src/static/tokens.css")).toBe((renderStaticCss as () => string)());
  });

  it("carry every colour role of the source, light and dark, with the same value", () => {
    for (const theme of ["light", "dark"] as const) {
      const tokens = themeTokens(css, theme);
      for (const [role, token] of Object.entries(json.color[theme])) {
        // One 8-bit unit: near-equal brand colours (focus and ink, on-primary and white) share one step.
        const painted = paint(`var(--ui-${role})`, tokens, theme);
        expect(channelDistance(painted, token.$value.hex.toLowerCase()), `${theme} ${role} ${painted}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("carry the radii of the JSON in the CSS", () => {
    const light = declarations(css);
    for (const [name, token] of Object.entries(json.radius)) {
      // The JSON value is the default; a brand kit may set `--kit-radius-<name>`.
      expect(light.get(`--ui-${name}-radius`)).toBe(`var(--kit-radius-${name}, ${String(token.$value.value)}${token.$value.unit})`);
    }
  });

  it("the static layer's tokens.css has the same colour values", () => {
    const staticCss = read("src/static/tokens.css");
    for (const theme of ["light", "dark"] as const) {
      const generated = themeTokens(css, theme);
      for (const [name, value] of themeTokens(staticCss, theme)) expect(generated.get(name), `${theme} ${name}`).toBe(value);
    }
  });

  it("fetch nothing and import nothing", () => {
    expect(css).not.toMatch(/url\(|@import|@font-face/);
  });
});

describe("base.css", () => {
  it("imports the tokens and nothing else", () => {
    expect([...base.matchAll(/@import\s+["']([^"']+)["']/g)].map((m) => m[1])).toEqual(["./tokens.css"]);
  });

  it("reads only tokens: every var() names a --ui-* token, and no raw colour is written", () => {
    const names = [...base.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1] ?? "");
    const known = new Set([...declarations(css).keys()]);
    for (const name of names) expect(known.has(name), name).toBe(true);
    expect(base.replace(/\/\*[\s\S]*?\*\//g, "").replace(/var\([^)]*\)/g, "")).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });

  it("has a reset, a typography, a focus ring, a forced-colours and a print part", () => {
    expect(base).toContain("box-sizing: border-box");
    expect(base).toContain("font-family: var(--ui-font-body)");
    expect(base).toContain(":focus-visible");
    expect(base).toContain("@media (forced-colors: active)");
    expect(base).toContain("@media print");
  });
});
