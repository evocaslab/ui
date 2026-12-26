// Works out the colour a CSS value paints, with what the components' rules use: `var()` with a fallback, `light-dark()`,
// `color-mix(in srgb, ...)`, `transparent`, `currentColor` and the inverse `color(from X srgb calc(1 - r) ...)`. jsdom
// computes none of these.
import { paint } from "./tokenColors";
import type { Theme } from "./tokenColors";

/** Red, green and blue 0 to 255, alpha 0 to 1. */
export type Rgba = readonly [number, number, number, number];

export interface Painted {
  tokens: ReadonlyMap<string, string>;
  theme: Theme;
  /** What `currentColor` is. */
  current?: Rgba;
}

/** The arguments of a function, split at its own commas (or spaces). */
function split(text: string, at: "," | " "): string[] {
  const parts: string[] = [];
  let depth = 0;
  let part = "";
  for (const char of text.trim()) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === at && depth === 0) {
      parts.push(part);
      part = "";
    } else part += char;
  }
  return [...parts, part].map((one) => one.trim()).filter((one) => one !== "");
}

function mix(one: Rgba, two: Rgba, share: number): Rgba {
  const alpha = one[3] * share + two[3] * (1 - share);
  const channel = (at: 0 | 1 | 2): number => (alpha === 0 ? 0 : (one[at] * one[3] * share + two[at] * two[3] * (1 - share)) / alpha);
  return [channel(0), channel(1), channel(2), alpha];
}

export function colour(value: string, on: Painted): Rgba {
  if (value === "transparent") return [0, 0, 0, 0];
  if (value.toLowerCase() === "currentcolor") {
    if (on.current === undefined) throw new Error("currentColor is not known here");
    return on.current;
  }
  const call = /^(var|light-dark|color-mix|color)\(([\s\S]*)\)$/.exec(value);
  const parts = split(call?.[2] ?? "", ",");
  const [first = "", second = "", third = ""] = parts;
  if (call?.[1] === "var") return colour(on.tokens.get(first) ?? parts.slice(1).join(", "), on);
  if (call?.[1] === "light-dark") return colour(on.theme === "light" ? first : second, on);
  if (call?.[1] === "color-mix" && first === "in srgb") {
    const [name = "", share = ""] = split(second, " ");
    if (!share.endsWith("%")) throw new Error(`no share in ${value}`);
    return mix(colour(name, on), colour(third, on), Number.parseFloat(share) / 100);
  }
  if (call?.[1] === "color") {
    const [from, name = "", ...rest] = split(call[2] ?? "", " ");
    if (from !== "from" || rest.join(" ") !== "srgb calc(1 - r) calc(1 - g) calc(1 - b)") throw new Error(`cannot read ${value}`);
    const [r, g, b, alpha] = colour(name, on);
    return [255 - r, 255 - g, 255 - b, alpha];
  }
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/.exec(paint(value, on.tokens, on.theme));
  if (hex === null) throw new Error(`cannot read the colour "${value}"`);
  return [Number.parseInt(hex[1] ?? "", 16), Number.parseInt(hex[2] ?? "", 16), Number.parseInt(hex[3] ?? "", 16), 1];
}

/** The `#rrggbb` that `top` shows over an opaque `under`. */
export function over(top: Rgba, under: Rgba): string {
  const [r, g, b] = mix([top[0], top[1], top[2], 1], [under[0], under[1], under[2], 1], top[3]);
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

/** The last value of `property` in the rules with exactly this selector, inside `@supports` too. */
export function lastValue(css: string, selector: string, property: string): string | undefined {
  let found: string | undefined;
  for (const chunk of css.replaceAll(/\/\*[\s\S]*?\*\//g, "").split("}")) {
    const open = chunk.lastIndexOf("{");
    const head = chunk.slice(0, Math.max(open, 0));
    if (head.slice(Math.max(head.lastIndexOf("{"), head.lastIndexOf(";")) + 1).trim() !== selector) continue;
    for (const line of chunk.slice(open + 1).split(";")) {
      const colon = line.indexOf(":");
      if (line.slice(0, Math.max(colon, 0)).trim() === property) found = line.slice(colon + 1).trim();
    }
  }
  return found;
}
