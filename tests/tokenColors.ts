// Reads the colours of a generated tokens.css as a browser would: per theme, with `var()` aliases, `light-dark()` and
// `oklch()` resolved to `#rrggbb`. Shared by the token and contrast tests.

// @ts-expect-error reason: a plain Node script (.mjs) without types; it holds the one OKLCH conversion.
import { oklchToHex } from "../scripts/release/build_tokens.mjs";

export type Theme = "light" | "dark";

const toHex = oklchToHex as (color: [number, number, number]) => string;

/** `--x: value` declarations of a piece of a stylesheet. */
export function declarations(block: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of block.matchAll(/(--[\w-]+):\s*([^;]+);/g)) found.set(match[1] ?? "", (match[2] ?? "").trim());
  return found;
}

function rule(css: string, selector: string): string {
  const at = css.indexOf(`\n${selector} {`);
  if (at < 0) throw new Error(`no rule ${selector}`);
  return css.slice(at, css.indexOf("\n}", at + 1));
}

/** Every custom property in force for a theme: the base rules, with the dark block over them in dark. */
export function themeTokens(css: string, theme: Theme): Map<string, string> {
  const base = [...declarations(rule(css, ":where(:root)")), ...declarations(rule(css, ":root"))];
  return new Map(theme === "dark" ? [...base, ...declarations(rule(css, ':root[data-theme="dark"]'))] : base);
}

/** The `#rrggbb` a colour value paints in a theme; a value that is not a colour of these forms is returned as it is. */
export function paint(value: string, tokens: ReadonlyMap<string, string>, theme: Theme): string {
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  if (reference !== null) return paint(tokens.get(reference[1] ?? "") ?? "", tokens, theme);
  const both = /^light-dark\((var\(--[\w-]+\)), (var\(--[\w-]+\))\)$/.exec(value);
  if (both !== null) return paint((theme === "light" ? both[1] : both[2]) ?? "", tokens, theme);
  const lch = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/.exec(value);
  if (lch !== null) return toHex([Number(lch[1]) / 100, Number(lch[2]), Number(lch[3])]);
  return value.toLowerCase();
}

/** The largest channel difference of two `#rrggbb` colours, 0 to 255. */
export function channelDistance(first: string, second: string): number {
  return Math.max(...[1, 3, 5].map((at) => Math.abs(Number.parseInt(first.slice(at, at + 2), 16) - Number.parseInt(second.slice(at, at + 2), 16))));
}
