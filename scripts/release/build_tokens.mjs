#!/usr/bin/env node
// Usage: node scripts/release/build_tokens.mjs [write|check]
// One source, three outputs: the brand's DTCG file `brand/generated/tokens.json` (made by brandforge from
// `brand/brand.yaml`: colour roles light and dark, font stacks) plus the tables below (the colour scales, radius,
// shadow, focus) become `src/tokens.css` (the `--ui-*` variables, no imports, no fonts to fetch), `src/tokens.json`
// (W3C DTCG, for Rust tools and design tooling) and `src/static/tokens.css` (the same without fonts, for pages without
// Vue). `check` exits 1 when a file is stale.
//
// Colour has two layers. The scales (`--ui-<hue>-<step>`, 11 steps in OKLCH) are raw colour; the semantic names
// (`--ui-paper`, `--ui-ink`, ...) are aliases of a step. Components read only the semantic layer, and a theme swaps
// only that layer.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const source = resolve(root, "brand/generated/tokens.json");
const targets = {
  css: resolve(root, "src/tokens.css"),
  json: resolve(root, "src/tokens.json"),
  static: resolve(root, "src/static/tokens.css"),
};
const readBrand = () => JSON.parse(readFileSync(source, "utf8"));

/** The look tokens the brand file does not hold: radii, shadows and the focus ring. */
const LOOK = {
  radius: { card: [8, "px"], chip: [999, "px"], control: [0.5, "rem"] },
  shadow: {
    raised: { y: 2, blur: 8, alpha: 0.2 },
    overlay: { y: 4, blur: 16, alpha: 0.25 },
  },
  scrim: 0.5,
  focus: { width: 2, offset: 2 },
};

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/**
 * The colour a scale step is pinned to: a brand role of one mode (`"light.paper"`) or a fixed `#rrggbb`. A step without
 * an anchor is interpolated in OKLCH between its neighbours, or faded toward the light or dark end of the scale.
 */
const ANCHORS = {
  neutral: {
    50: "light.paper", 100: "dark.ink", 200: "light.surface-sunken", 300: "dark.muted", 400: "dark.border-strong",
    500: "light.border-strong", 600: "light.muted", 700: "dark.surface-sunken", 800: "dark.surface", 900: "light.ink",
    950: "dark.paper",
  },
  brand: {
    200: "dark.primary-text", 400: "dark.primary", 600: "light.primary", 700: "light.primary-text",
    950: "dark.on-primary",
  },
  red: { 300: "#ffb4ab", 700: "#b3261e" },
};

/** Semantic colour name to the scale step it is in light and in dark. `white` is the one colour outside the scales. */
const ALIASES = {
  paper: ["neutral-50", "neutral-950"],
  surface: ["white", "neutral-800"],
  "surface-sunken": ["neutral-200", "neutral-700"],
  ink: ["neutral-900", "neutral-100"],
  muted: ["neutral-600", "neutral-300"],
  "border-strong": ["neutral-500", "neutral-400"],
  primary: ["brand-600", "brand-400"],
  "on-primary": ["white", "brand-950"],
  "primary-text": ["brand-700", "brand-200"],
  focus: ["neutral-900", "neutral-100"],
};

const WHITE = [1, 0, 0];
/** Lightness, and the share of the nearest anchor's chroma, at the two ends of a scale that have no anchor. */
const ENDS = { 50: { l: 0.975, chroma: 0.15 }, 950: { l: 0.25, chroma: 0.6 } };

const channels = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
const linear = (c) => (c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c) => (c <= 0.003_130_8 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const round = (value, digits) => Number(value.toFixed(digits));

/** `#rrggbb` to `[L (0..1), C, H (degrees)]`, rounded as written in the files. */
export function hexToOklch(hex) {
  const [r, g, b] = channels(hex).map(linear);
  const l = Math.cbrt(0.412_221_470_8 * r + 0.536_332_536_3 * g + 0.051_445_992_9 * b);
  const m = Math.cbrt(0.211_903_498_2 * r + 0.680_699_545_1 * g + 0.107_396_956_6 * b);
  const s = Math.cbrt(0.088_302_461_9 * r + 0.281_718_837_6 * g + 0.629_978_700_5 * b);
  const lightness = 0.210_454_255_3 * l + 0.793_617_785 * m - 0.004_072_046_8 * s;
  const a = 1.977_998_495_1 * l - 2.428_592_205 * m + 0.450_593_709_9 * s;
  const bee = 0.025_904_037_1 * l + 0.782_771_766_2 * m - 0.808_675_766 * s;
  const chroma = Math.hypot(a, bee);
  const hue = chroma < 0.0001 ? 0 : (Math.atan2(bee, a) * 180) / Math.PI;
  return [round(lightness, 4), round(chroma, 4), round((hue + 360) % 360, 2)];
}

/** `[L, C, H]` to `#rrggbb`, channels outside sRGB clipped. */
export function oklchToHex([lightness, chroma, hue]) {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.396_337_777_4 * a + 0.215_803_757_3 * b) ** 3;
  const m = (lightness - 0.105_561_345_8 * a - 0.063_854_172_8 * b) ** 3;
  const s = (lightness - 0.089_484_177_5 * a - 1.291_485_548 * b) ** 3;
  const rgb = [
    4.076_741_662_1 * l - 3.307_711_591_3 * m + 0.230_969_929_2 * s,
    -1.268_438_004_6 * l + 2.609_757_401_1 * m - 0.341_319_396_5 * s,
    -0.004_196_086_3 * l - 0.703_418_614_7 * m + 1.707_614_701 * s,
  ];
  return `#${rgb.map((c) => Math.round(Math.min(1, Math.max(0, gamma(Math.max(0, c)))) * 255).toString(16).padStart(2, "0")).join("")}`;
}

const hex = (token) => token.$value.hex.toLowerCase();

function anchorHex(brand, anchor) {
  if (anchor.startsWith("#")) return anchor;
  const [mode, role] = anchor.split(".");
  return hex(brand.color[mode][role]);
}

/** Between two OKLCH colours, the hue the short way round. */
function mix(from, to, amount) {
  const turn = ((to[2] - from[2] + 540) % 360) - 180;
  return [
    round(from[0] + (to[0] - from[0]) * amount, 4),
    round(from[1] + (to[1] - from[1]) * amount, 4),
    round((from[2] + turn * amount + 360) % 360, 2),
  ];
}

/** The 11 `[step, [L, C, H]]` pairs of one hue. */
function scale(brand, anchors) {
  const known = new Map(Object.entries(anchors).map(([step, anchor]) => [Number(step), hexToOklch(anchorHex(brand, anchor))]));
  for (const end of [50, 950]) {
    if (known.has(end)) continue;
    const near = [...known].sort(([a], [b]) => Math.abs(a - end) - Math.abs(b - end))[0][1];
    known.set(end, [ENDS[end].l, round(near[1] * ENDS[end].chroma, 4), near[2]]);
  }
  const pinned = [...known.keys()].sort((a, b) => a - b);
  return STEPS.map((step) => {
    if (known.has(step)) return [step, known.get(step)];
    const low = pinned.findLast((at) => at < step);
    const high = pinned.find((at) => at > step);
    const amount = (STEPS.indexOf(step) - STEPS.indexOf(low)) / (STEPS.indexOf(high) - STEPS.indexOf(low));
    return [step, mix(known.get(low), known.get(high), amount)];
  });
}

export function scales(brand = readBrand()) {
  return Object.fromEntries(Object.entries(ANCHORS).map(([hue, anchors]) => [hue, scale(brand, anchors)]));
}

const oklch = ([l, c, h]) => `oklch(${String(round(l * 100, 2))}% ${String(c)} ${String(h)})`;
const pct = (alpha) => `${String(Math.round(alpha * 100))}%`;
const block = (pairs, indent) => pairs.map(([name, value]) => `${indent}--ui-${name}: ${value};`).join("\n");

/** The semantic aliases of one mode; fails when a step no longer shows the brand's colour (a rebrand moved it). */
function aliases(brand, theme, all) {
  const at = theme === "light" ? 0 : 1;
  const steps = new Map(Object.entries(all).flatMap(([hue, list]) => list.map(([step, value]) => [`${hue}-${String(step)}`, value])));
  steps.set("white", WHITE);
  return Object.entries(ALIASES).map(([role, names]) => {
    const want = hex(brand.color[theme][role]);
    const got = oklchToHex(steps.get(names[at]));
    const far = channels(want).some((c, i) => Math.abs(c - channels(got)[i]) > 1.5 / 255);
    if (far) throw new Error(`${theme} ${role}: ${names[at]} is ${got}, the brand says ${want}; fix ALIASES or ANCHORS`);
    return [role, `var(--ui-${names[at]})`];
  });
}

function sheet(brand, header, fonts) {
  const all = scales(brand);
  const light = aliases(brand, "light", all);
  const dark = aliases(brand, "dark", all);
  const primitives = [
    ["white", oklch(WHITE)],
    ...Object.entries(all).flatMap(([hue, list]) => list.map(([step, value]) => [`${hue}-${String(step)}`, oklch(value)])),
  ];
  const look = [
    // A brand kit rounds these with `--kit-radius-*` (docs/usage.md "What a kit may and may not set"); an app's own
    // `:root` rule still wins, because it declares the same property later.
    ["card-radius", `var(--kit-radius-card, ${String(LOOK.radius.card[0])}${LOOK.radius.card[1]})`],
    ["chip-radius", `var(--kit-radius-chip, ${String(LOOK.radius.chip[0])}${LOOK.radius.chip[1]})`],
    ["control-radius", `var(--kit-radius-control, ${String(LOOK.radius.control[0])}${LOOK.radius.control[1]})`],
    ["inner-radius-min", "0.25rem"],
    ["card-padding", "0.75rem"],
    ["card-border-width", "1px"],
    ["card-shadow", "none"],
    ["shadow-raised", `0 ${String(LOOK.shadow.raised.y)}px ${String(LOOK.shadow.raised.blur)}px rgb(0 0 0 / ${pct(LOOK.shadow.raised.alpha)})`],
    ["shadow-overlay", `0 ${String(LOOK.shadow.overlay.y)}px ${String(LOOK.shadow.overlay.blur)}px rgb(0 0 0 / ${pct(LOOK.shadow.overlay.alpha)})`],
    ["scrim", `rgb(0 0 0 / ${pct(LOOK.scrim)})`],
    ["scroll-thumb", "color-mix(in srgb, var(--ui-ink) 28%, transparent)"],
    ["scroll-thumb-hover", "color-mix(in srgb, var(--ui-ink) 48%, transparent)"],
    ["scroll-track", "transparent"],
  ];
  return `${header}
:root {
  color-scheme: light;
  /* Scales: raw colour. Components read the semantic names below, never these. */
${block(primitives, "  ")}
  /* Semantic layer: what components read and a theme swaps. */
${block(light, "  ")}
${fonts}${block(look, "  ")}
  --focus-ring: ${String(LOOK.focus.width)}px solid var(--ui-focus);
  --focus-offset: ${String(LOOK.focus.offset)}px;
}

/* No specificity, so an app's own --ui-danger wins; the colour follows color-scheme. */
:where(:root) {
  --ui-danger: light-dark(var(--ui-red-700), var(--ui-red-300));
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
${block(dark, "    ")}
  }
}

:root[data-theme="dark"] {
  color-scheme: dark;
${block(dark, "  ")}
}

:root[data-theme="light"] {
  color-scheme: light;
}
`;
}

export function renderCss(brand = readBrand()) {
  const stack = (name) => brand.font[name].$value.map((f) => (/\s/.test(f) ? `"${f}"` : f)).join(", ");
  const fonts = [
    ["font-display", stack("display")],
    ["font-body", stack("body")],
    ["font-mono", 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace'],
  ];
  return sheet(
    brand,
    `/* Generated by scripts/release/build_tokens.mjs from brand/generated/tokens.json (brand/brand.yaml) and its tables.
   Do not edit; run \`just release-tokens\`. The --ui-* design tokens, light and dark: follows the OS, or
   <html data-theme="light|dark"> (the theme switch sets it). Imports nothing and fetches nothing. */`,
    `${block(fonts, "  ")}\n`,
  );
}

export function renderStaticCss(brand = readBrand()) {
  return sheet(
    brand,
    `/* Generated by scripts/release/build_tokens.mjs; do not edit, run \`just release-tokens\`. Design tokens for pages
   without Vue (docs/static-layer.md): the --ui-* variables the kit's components read, light and dark, without the
   fonts. Follows the OS, or <html data-theme="light|dark"> (ui.js sets it). */`,
    "",
  ) + motionCss();
}

// The motion tokens (hand-written in src/motion.css), for pages that load only the static token file.
function motionCss() {
  const css = readFileSync(resolve(root, "src/motion.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return `\n${css.replace(/\n\s*(?=\n)/g, "").trimStart()}`;
}

export function renderJson(brand = readBrand()) {
  const dim = ([value, unit]) => ({ $type: "dimension", $value: { value, unit } });
  const shadow = (s) => ({
    $type: "shadow",
    $value: {
      color: { colorSpace: "srgb", components: [0, 0, 0], alpha: s.alpha },
      offsetX: { value: 0, unit: "px" },
      offsetY: { value: s.y, unit: "px" },
      blur: { value: s.blur, unit: "px" },
      spread: { value: 0, unit: "px" },
    },
  });
  const step = (value) => ({ $type: "color", $value: { colorSpace: "oklch", components: value, hex: oklchToHex(value) } });
  const scaleGroup = Object.fromEntries(
    Object.entries(scales(brand)).map(([hue, list]) => [hue, Object.fromEntries(list.map(([name, value]) => [name, step(value)]))]),
  );
  const out = {
    $description:
      "Generated by scripts/release/build_tokens.mjs from brand/generated/tokens.json and its tables. Do not edit; run `just release-tokens`. Format: W3C Design Tokens (DTCG) 2025.10. The CSS names are --ui-<group>-<name>, semantic colours --ui-<role>, scale steps --ui-<hue>-<step>.",
    color: brand.color,
    scale: scaleGroup,
    font: brand.font,
    radius: { card: dim(LOOK.radius.card), chip: dim(LOOK.radius.chip), control: dim(LOOK.radius.control) },
    shadow: { raised: shadow(LOOK.shadow.raised), overlay: shadow(LOOK.shadow.overlay) },
    scrim: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0], alpha: LOOK.scrim } },
    focus: { width: dim([LOOK.focus.width, "px"]), offset: dim([LOOK.focus.offset, "px"]) },
  };
  return `${JSON.stringify(out, null, 2)}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] ?? "write";
  const wanted = { css: renderCss(), json: renderJson(), static: renderStaticCss() };
  if (mode === "write") {
    for (const [key, path] of Object.entries(targets)) writeFileSync(path, wanted[key]);
    console.log("wrote src/tokens.css, src/tokens.json and src/static/tokens.css");
  } else if (mode === "check") {
    const stale = Object.keys(targets).filter((key) => readFileSync(targets[key], "utf8") !== wanted[key]);
    if (stale.length > 0) {
      console.error(`stale: ${stale.map((key) => targets[key]).join(", ")}; run \`just release-tokens\``);
      process.exit(1);
    }
    console.log("tokens are current");
  } else {
    console.error("usage: build_tokens.mjs [write|check]");
    process.exit(2);
  }
}
