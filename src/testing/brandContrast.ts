// Checks a Brandforge kit as the kit's components will paint it: the mapping is read from `brand.css` itself, so
// the check and the look cannot drift.

import { AA_TEXT, contrastRatio, UI_CONTRAST_DEFAULT } from "../theme/themeColors";

type Theme = "light" | "dark";
type Tokens = ReadonlyMap<string, string>;
type Rgb = [number, number, number];

const REQUIRED = ["--color-paper", "--color-ink", "--color-primary"];
const BACKGROUNDS = ["paper", "surface", "surface-sunken"];
const TEXT = ["ink", "muted", "primary-text", "danger"];
// `banner-success` and `banner-warning` are the kit's success and warning (the field check mark, the banners' edges).
const PARTS = ["border-strong", "focus", "primary", "danger", "banner-success", "banner-warning"];
const PAIRS: readonly [string, string, number][] = [
  ...BACKGROUNDS.flatMap((under) => TEXT.map((over): [string, string, number] => [over, under, AA_TEXT])),
  ["on-primary", "primary", AA_TEXT],
  ...["paper", "surface"].flatMap((under) => PARTS.map((over): [string, string, number] => [over, under, UI_CONTRAST_DEFAULT])),
];

/** The CSS without its comments, in one pass. */
function clean(css: string): string {
  const [head = "", ...rest] = css.split("/*");
  return head + rest.map((part) => part.slice(part.indexOf("*/") === -1 ? part.length : part.indexOf("*/") + 2)).join("");
}

/** The custom properties of every rule whose whole selector is `selector`, at any nesting depth. */
function declarations(css: string, selector: string): [string, string][] {
  const found: [string, string][] = [];
  // Split, not a regular expression: the text is the consumer's file, and this stays linear.
  for (const chunk of css.split("}")) {
    const open = chunk.lastIndexOf("{");
    const head = chunk.slice(0, Math.max(open, 0));
    if (open === -1 || head.slice(head.lastIndexOf("{") + 1).trim() !== selector) continue;
    for (const line of chunk.slice(open + 1).split(";")) {
      const colon = line.indexOf(":");
      const name = line.slice(0, Math.max(colon, 0)).trim();
      if (name.startsWith("--")) found.push([name, line.slice(colon + 1).trim()]);
    }
  }
  return found;
}

/** Splits at the top-level commas of a function's arguments. */
function args(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < text.length; at += 1) {
    if (text[at] === "(") depth += 1;
    else if (text[at] === ")") depth -= 1;
    else if (text[at] === "," && depth === 0) {
      parts.push(text.slice(from, at).trim());
      from = at + 1;
    }
  }
  parts.push(text.slice(from).trim());
  return parts;
}

function hex(value: string): Rgb | undefined {
  const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(value);
  const long = short === null ? /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value) : short;
  if (long === null) return undefined;
  const channel = (part = ""): number => Number.parseInt(part.length === 1 ? part + part : part, 16);
  return [channel(long[1]), channel(long[2]), channel(long[3])];
}

/** The colour a value paints, or undefined when it names something missing or a form this check does not know. */
function painter(tokens: Tokens, theme: Theme): (value: string) => Rgb | undefined {
  const paint = (value: string, depth = 0): Rgb | undefined => {
    if (depth > 12) return undefined;
    const call = /^(var|light-dark|color-mix)\(([\s\S]*)\)$/.exec(value);
    if (call === null) return hex(value);
    const parts = args(call[2] ?? "");
    const [first = "", second = "", third = ""] = parts;
    const next = (part: string): Rgb | undefined => paint(part, depth + 1);
    if (call[1] === "var") return next(tokens.get(first) ?? parts.slice(1).join(", "));
    if (call[1] === "light-dark") return next(theme === "light" ? first : second);
    const gap = second.lastIndexOf(" ");
    const share = second.endsWith("%") ? Number(second.slice(gap + 1, -1)) / 100 : Number.NaN;
    const one = next(second.slice(0, Math.max(gap, 0)).trim());
    const two = next(third);
    if (Number.isNaN(share) || one === undefined || two === undefined) return undefined;
    return [0, 1, 2].map((at) => Math.round((one[at] ?? 0) * share + (two[at] ?? 0) * (1 - share))) as Rgb;
  };
  return paint;
}

const toHex = (rgb: Rgb): string => `#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}`;

/**
 * Every pair of a Brandforge kit that fails WCAG AA where the components use it, light and dark; an empty list is a
 * pass. `tokensCss` is the app's `brand/generated/tokens.css`, `bridgeCss` the text of `@evocaslab/ui/brand.css`.
 * A missing or unreadable colour is a problem too, so nothing passes unchecked. In a test:
 * `expect(brandContrastProblems(read("brand/generated/tokens.css"), read(bridgePath))).toEqual([])`.
 */
export function brandContrastProblems(tokensCss: string, bridgeCss: string): string[] {
  const kit = clean(tokensCss);
  const bridge = clean(bridgeCss);
  const problems: string[] = [];
  // A kit without a dark block has one theme only. A hand-written kit may switch by the system's setting alone, so the
  // `prefers-color-scheme` block (`:root:not(…)`) counts too.
  const dark = [...declarations(kit, ':root:not([data-theme="light"])'), ...declarations(kit, ':root[data-theme="dark"]')];
  const themes: Theme[] = dark.length > 0 ? ["light", "dark"] : ["light"];
  for (const theme of themes) {
    const tokens = new Map([
      ...declarations(kit, ":root"),
      ...(theme === "dark" ? dark : []),
      ...declarations(bridge, ":root"),
      ...declarations(bridge, ":root:root"),
    ]);
    const missing = REQUIRED.filter((name) => !tokens.has(name));
    if (missing.length > 0) {
      problems.push(`${theme}: the kit has no ${missing.join(", ")}`);
      continue;
    }
    const paint = painter(tokens, theme);
    for (const [over, under, least] of PAIRS) {
      const front = paint(`var(--ui-${over})`);
      const back = paint(`var(--ui-${under})`);
      if (front === undefined || back === undefined) {
        problems.push(`${theme}: ${over} on ${under} cannot be read (use #rrggbb colours)`);
        continue;
      }
      const ratio = contrastRatio(toHex(front), toHex(back));
      if (ratio < least) problems.push(`${theme}: ${over} ${toHex(front)} on ${under} ${toHex(back)} is ${ratio.toFixed(2)}:1, needs ${String(least)}:1`);
    }
  }
  return problems;
}
