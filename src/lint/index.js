// "@evocaslab/ui/lint": ESLint rules that keep an app's own files on the shared look. Plain JavaScript without a
// dependency, because the consumer's ESLint loads it from node_modules; types in index.d.ts, use in docs/look-lint.md.
//
// Two promises every repair of a value keeps: it is made only where one answer is right, and it carries the old value as
// the `var()` fallback, so a page looks the same when a token file is not imported. One repair changes the look on
// purpose: `no-app-wide-style` moves an element rule into `@layer app-base`, where the kit's parts win over it.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { maskCalls, scanCss } from "./scanCss.js";

/** `/* look-ok: why *\/` (or `<!-- look-ok: why -->`) on the line or the line above; without a reason it does not count. */
const EXCUSE = /look-ok:\s*(?!\*\/|-->)\S/u;
/** A task of the library (`B-260101-slug` or `ui#12`), which an excuse for painting over a part must also name. */
const TASK = /\b(?:B-\d{6}-[\w-]+|ui#\d+)/u;
/** What to do instead of painting over a part. */
const ALLOWED = "set a brand token or the part's variable, use a prop or slot, or file a library task for what is missing";
const PX_PER_REM = 16;
/** Narrowest phone the kit supports (320 px) less a 16 px margin on both sides. */
const PHONE_PX = 288;

const SPACE_STEPS = [
  ["--ui-space-1", 4],
  ["--ui-space-2", 8],
  ["--ui-space-3", 12],
  ["--ui-space-4", 16],
  ["--ui-space-5", 24],
  ["--ui-space-6", 32],
  ["--ui-space-8", 48],
];

const toPx = (number, unit) => Number(number) * (unit.toLowerCase() === "rem" ? PX_PER_REM : 1);
const toRem = (px) => `${String(px / PX_PER_REM)}rem`;
/** The px and rem lengths of a value, each with its sign, number and unit. */
const lengths = (value) => [...value.matchAll(/(?<![\w.#-])(-?)(\d*\.?\d+)(px|rem)\b/giu)];

// ---- where the CSS is ------------------------------------------------------------------------------------------------

function cssParts(filename, text) {
  if (!/\.vue$/iu.test(filename)) return [{ css: text, offset: 0, lineComments: /\.s[ac]ss$/iu.test(filename), inline: false, scoped: /\.module\.\w+$/iu.test(filename) }];
  const parts = [];
  for (const match of text.matchAll(/(<style\b([^>]*)>)([\s\S]*?)<\/style>/giu)) {
    parts.push({ css: match[3], offset: match.index + match[1].length, lineComments: /lang=["']s[ac]ss/iu.test(match[2]), inline: false, scoped: /\b(?:scoped|module)\b/u.test(match[2]) });
  }
  const template = /<template\b[\s\S]*<\/template>/iu.exec(text);
  if (template !== null) {
    for (const match of template[0].matchAll(/(<([\w-]+)\b(?:[^<>"]|"[^"]*")*?\sstyle=")([^"]*)"/giu)) {
      const offset = template.index + match.index + match[1].length;
      parts.push({ css: match[3], offset, lineComments: false, inline: true, selector: match[2] });
    }
  }
  return parts;
}

/** The scan is the slow part and every rule needs the same one. */
const scans = new WeakMap();
function declarationsOf(sourceCode, filename) {
  let list = scans.get(sourceCode);
  if (list === undefined) {
    list = cssParts(filename, sourceCode.text).flatMap((part) =>
      scanCss(part.css, part).map((d) => ({
        ...d,
        start: d.start + part.offset,
        end: d.end + part.offset,
        inline: part.inline,
        scoped: part.inline || part.scoped,
        selectors: part.inline ? [part.selector] : d.selectors,
        // The whole rule, for a repair that moves or removes it.
        rule: part.inline || d.block.end === undefined ? undefined : [d.block.start + part.offset, d.block.end + part.offset],
      })),
    );
    scans.set(sourceCode, list);
  }
  return list;
}

/** The rule at `[from, to]` inside `@layer app-base`, indented one step. */
function inAppBase(text, [from, to]) {
  const indent = /(?:^|\n)([ \t]*)$/u.exec(text.slice(0, from))?.[1] ?? "";
  const body = text.slice(from, to).replace(/\n(?=[^\r\n])/gu, "\n  ");
  return `@layer app-base {\n${indent}  ${body}\n${indent}}`;
}

/**
 * A rule over declarations. `check` returns `{ index, length, messageId, data, fix?, layer?, remove? }` for each finding:
 * `fix` replaces the found text, `layer` moves the whole rule into `app-base`, `remove` offers to delete the rule.
 */
function cssRule({ description, messages, schema = [], check, namedToo = false, suggests = false }) {
  return {
    meta: { type: "suggestion", docs: { description }, fixable: "code", hasSuggestions: suggests, schema, messages },
    create(context) {
      const { sourceCode } = context;
      return {
        Program() {
          const all = declarationsOf(sourceCode, context.filename);
          for (const declaration of all) {
            // A custom property is where a value gets its name, and paper has no theme or width to follow.
            if (declaration.prop.startsWith("--") && !namedToo) continue;
            if (declaration.atRules.some((rule) => /^@(?:media\b.*\bprint\b|page\b|font-face\b)/iu.test(rule))) continue;
            for (const finding of check(declaration, context.options[0] ?? {}, all)) {
              const from = declaration.start + finding.index;
              const to = from + finding.length;
              if (excused(sourceCode, from, finding.task)) continue;
              let fix = null;
              if (finding.fix !== undefined) fix = (fixer) => fixer.replaceTextRange([from, to], finding.fix);
              else if (finding.layer) fix = (fixer) => fixer.replaceTextRange(declaration.rule, inAppBase(sourceCode.text, declaration.rule));
              context.report({
                loc: { start: sourceCode.getLocFromIndex(from), end: sourceCode.getLocFromIndex(to) },
                messageId: finding.messageId,
                data: finding.data ?? {},
                fix,
                suggest: finding.remove ? [{ messageId: "remove", fix: (fixer) => fixer.removeRange(declaration.rule) }] : [],
              });
            }
          }
        },
      };
    },
  };
}

/** With `task`, the excuse needs words of its own and a library task. */
function excuses(line, task) {
  const excuse = EXCUSE.exec(line);
  if (excuse === null) return false;
  if (!task) return true;
  const why = line.slice(excuse.index + "look-ok:".length).split(/\*\/|--!?>/u, 1)[0];
  return TASK.test(why) && /\p{L}/u.test(why.replace(new RegExp(TASK, "gu"), ""));
}

function excused(sourceCode, index, task = false) {
  const { line } = sourceCode.getLocFromIndex(index);
  if (excuses(sourceCode.lines[line - 1], task)) return true;
  const above = sourceCode.lines[line - 2] ?? "";
  return /^\s*(?:\/\*|\*|<!--|\/\/)/u.test(above) && excuses(above, task);
}

// ---- colour ----------------------------------------------------------------------------------------------------------

const RAW_COLOUR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^()]*\)|(?<![\w.#-])(?:white|black|red|green|blue|gr[ae]y|silver|orange|yellow|purple|pink|brown|navy|teal|maroon|olive|crimson|tomato|gold|(?:dark|light|dim|slate|steel|royal|forest|sea|sky|hot|deep)(?:gr[ae]y|green|red|blue|orange|pink))(?![\w-])/giu;
const COLOUR_PROPS = /^(?:color|background|background-color|background-image|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?|outline(?:-color)?|fill|stroke|box-shadow|text-shadow|filter|caret-color|accent-color|column-rule(?:-color)?|text-decoration(?:-color)?|scrollbar-color|stop-color)$/u;

const NEUTRAL_ENDS = new Set(["#ffffff", "#000000"]);

/** `#ABC` and `#aabbcc` are one colour; anything but a plain hex is left as text. */
function sameColour(colour) {
  const text = colour.toLowerCase().replace(/\s+/gu, " ").trim();
  if (text === "white") return "#ffffff";
  if (text === "black") return "#000000";
  return /^#[0-9a-f]{3}$/u.test(text) ? `#${[...text.slice(1)].map((c) => c + c).join("")}` : text;
}

/**
 * The colours an app names itself: `{ "#1f2937": "--ui-ink" }` from the text of its token stylesheet. Only the light
 * values of `:root` count; a colour with two names, white and black are left out, since they have no one right name.
 */
export function coloursFrom(css) {
  const names = new Map();
  for (const { prop, value, selectors, atRules } of scanCss(cssText(css))) {
    if (!prop.startsWith("--") || atRules.length > 0 || !selectors.every(isRoot)) continue;
    const colour = sameColour(value);
    if (!/^(?:#[0-9a-f]{6}|(?:rgba?|hsla?|oklch)\([^()]*\))$/u.test(colour) || NEUTRAL_ENDS.has(colour)) continue;
    names.set(colour, [...(names.get(colour) ?? []), prop]);
  }
  return Object.fromEntries([...names].filter(([, list]) => list.length === 1).map(([colour, [name]]) => [colour, name]));
}

/** A name says what it is for: text colours do not go under text, and surfaces do not become text. */
function fits(prop, name) {
  const isText = /(?:^|-)(?:on|ink|text|fg|foreground|muted)(?:-|$)/u.test(name);
  const isGround = /(?:^|-)(?:paper|surface|bg|background|sunken)(?:-|$)/u.test(name);
  if (prop.startsWith("background")) return !isText;
  if (prop === "color" || prop === "fill" || prop === "stroke") return !isGround;
  return !isText && !isGround;
}

/**
 * Never repaired: a text colour that follows the theme over a ground that does not, or the other way round, is
 * unreadable in dark mode, and one declaration does not show the other.
 */
function checkColour({ prop, value, selectors }, { colours = {} }) {
  if (!COLOUR_PROPS.test(prop)) return [];
  // Inside `var()` it is the fallback; in a mask only the alpha counts; a mix with a token follows that token.
  let open = maskCalls(value, ["var"]);
  if (/var\(/u.test(value)) open = maskCalls(open, ["color-mix"]);
  // A code that a camera reads needs dark on light in every theme.
  if (selectors.some((selector) => /qr|barcode/iu.test(selector))) return [];
  const found = [];
  for (const match of open.matchAll(RAW_COLOUR)) {
    const raw = match[0];
    if (/^\w+\(\s*var|\(\s*from\b/iu.test(value.slice(match.index))) continue;
    if (/^(?:rgb|hsl)a?\(\s*[,/ ]/iu.test(raw)) continue;
    // Shadows are dark in both themes; the shadow rule of the kit names them, a colour name would not help.
    const shadow = /shadow|filter/u.test(prop);
    const name = colours[sameColour(raw)];
    const right = !shadow && name !== undefined && fits(prop, name);
    found.push({
      index: match.index,
      length: raw.length,
      messageId: shadow ? "shadow" : right ? "named" : "raw",
      data: { raw, name: name ?? "" },
    });
  }
  // One report per shadow, not one per layer.
  return found.length > 1 && found[0].messageId === "shadow" ? found.slice(0, 1) : found;
}

// ---- spacing ---------------------------------------------------------------------------------------------------------

const SPACE_PROPS = /^(?:margin|padding|gap|row-gap|column-gap|grid-gap)(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?$/u;

const isRoot = (selector) => /^(?::where\()?:root\)?$/u.test(selector);

/** The CSS of a stylesheet, or of the `<style>` blocks when a whole `.vue` file is given. */
function cssText(source) {
  if (!/<style\b/u.test(source)) return source;
  return cssParts("a.vue", source).filter((part) => !part.inline).map((part) => part.css).join("\n");
}

/** The app's own scale, `[["--space-2", 8], ...]`, from the text of its token stylesheet; empty when it has none. */
export function stepsFrom(css) {
  const steps = new Map();
  for (const { prop, value, selectors, atRules } of scanCss(cssText(css))) {
    const length = /^(\d*\.?\d+)(px|rem)$/iu.exec(value);
    if (length === null || atRules.length > 0 || !selectors.every(isRoot)) continue;
    if (!/^--(?:\w+-)*(?:space|spacing|sp|gap)-\w+$/u.test(prop)) continue;
    const px = toPx(length[1], length[2]);
    if (!steps.has(px)) steps.set(px, prop);
  }
  return steps.size < 3 ? [] : [...steps].map(([px, name]) => [name, px]).sort((a, b) => a[1] - b[1]);
}

function checkSpace({ prop, value }, { imported = false, steps = [] }) {
  const own = steps.length > 0;
  const scale = own ? steps : SPACE_STEPS;
  if (!SPACE_PROPS.test(prop)) return [];
  const found = [];
  const open = maskCalls(value, ["var", "calc", "clamp", "min", "max", "env"]);
  for (const match of lengths(open)) {
    const [raw, minus, number, unit] = match;
    const px = toPx(number, unit);
    // Up to 2 px is a hairline correction, over 56 px a layout size; neither is a step of the scale.
    if (px <= 2 || px > 56) continue;
    const near = scale.filter(([, step]) => Math.abs(step - px) <= 1).sort((a, b) => Math.abs(a[1] - px) - Math.abs(b[1] - px));
    const [step] = near;
    const data = { raw, names: around(px, scale) };
    if (step === undefined) {
      found.push({ index: match.index, length: raw.length, messageId: "offScale", data });
      continue;
    }
    const token = own || imported ? `var(${step[0]})` : `var(${step[0]}, ${toRem(step[1])})`;
    found.push({
      index: match.index,
      length: raw.length,
      messageId: "onScale",
      data: { raw, name: step[0] },
      fix: minus === "" ? token : `calc(-1 * ${token})`,
    });
  }
  return found;
}

function around(px, scale) {
  const sorted = [...scale].sort((a, b) => Math.abs(a[1] - px) - Math.abs(b[1] - px));
  return sorted.slice(0, 2).map(([name, step]) => `${name} (${toRem(step)})`).join(" or ");
}

// ---- corners ---------------------------------------------------------------------------------------------------------

function checkRadius({ prop, value }) {
  if (!/^border(?:-[a-z]+){0,2}-radius$/u.test(prop)) return [];
  const found = [];
  for (const match of lengths(maskCalls(value, ["var", "calc", "min", "max"]))) {
    const raw = match[0];
    const px = toPx(match[2], match[3]);
    if (px === 0) continue;
    if (px >= 99) found.push({ index: match.index, length: raw.length, messageId: "pill", fix: `var(--ui-chip-radius, ${raw})`, data: { raw } });
    else found.push({ index: match.index, length: raw.length, messageId: "corner", data: { raw } });
  }
  return found;
}

// ---- columns that cannot shrink --------------------------------------------------------------------------------------

/**
 * `1fr` means `minmax(auto, 1fr)`: the column is never narrower than its longest word or field, so on a phone it pushes
 * the page wide. `minmax(0, 1fr)` is the same column that may shrink; a grid with no columns has one such `auto` column.
 */
function checkColumns({ prop, value, selectors, siblings, lead }, _options, all) {
  if (/^grid-(?:template|auto)-columns$/u.test(prop)) {
    const open = maskCalls(value, ["minmax", "var", "calc", "fit-content"]);
    return [...open.matchAll(/(?<![\w.-])\d*\.?\d+fr\b/giu)].map((match) => ({
      index: match.index,
      length: match[0].length,
      messageId: "column",
      data: { raw: match[0] },
      fix: `minmax(0, ${match[0]})`,
    }));
  }
  if (prop !== "display" || value !== "grid") return [];
  // A box that centres or lines up its content sizes to it on purpose (an icon in a circle).
  if (siblings.some((other) => /^(?:grid$|grid-template|grid-auto-(?:columns|flow)|place-|justify-)/u.test(other.prop))) return [];
  const selector = selectors.join(" ");
  const columns = /^grid(?:-template(?:-columns|-areas)?|-auto-(?:columns|flow))?$/u;
  if (all.some((other) => columns.test(other.prop) && other.selectors.join(" ") === selector)) return [];
  return [{ index: 0, length: value.length, messageId: "oneColumn", fix: `grid;${lead}grid-template-columns: minmax(0, 1fr)` }];
}

// ---- text too faint to read ------------------------------------------------------------------------------------------

const INK = /(?:^|-)(?:ink|text|muted|faint|soft|on-surface|on-background|foreground|fg)(?:-|$)/u;
const NOT_TEXT = /disabled|hover|dragg|busy|loading|::|icon|img|svg|ghost/iu;

function checkFaded({ prop, value, selectors, siblings, atRules }) {
  const finding = { index: 0, length: value.length, messageId: "faded", data: { raw: value } };
  if (prop === "color" || (prop.startsWith("--") && INK.test(prop))) {
    const mix = /^color-mix\(in [\w-]+,\s*(?:var\(--([\w-]+)\)|currentcolor)\s+(\d+(?:\.\d+)?)%,\s*transparent\)$/iu.exec(value);
    if (mix === null || Number(mix[2]) >= 75 || (mix[1] !== undefined && !INK.test(mix[1]))) return [];
    return [finding];
  }
  if (prop !== "opacity" || atRules.length > 0 || NOT_TEXT.test(selectors.join(" "))) return [];
  const amount = value.endsWith("%") ? Number(value.slice(0, -1)) / 100 : Number(value);
  if (!(amount >= 0.4 && amount < 0.8)) return [];
  const isText = /[-_.](?:hint|note|meta|caption|subtitle|text|label|empty|help|muted|intro|lead)\b/u.test(selectors.at(-1) ?? "");
  return isText || siblings.some((other) => /^(?:font|font-size|font-weight|line-height|color|letter-spacing)$/u.test(other.prop)) ? [finding] : [];
}

// ---- a style that reaches the whole app ------------------------------------------------------------------------------

const PAGE_TAGS = /^(?:html|body|main)$/u;

/** Split a selector list at its top-level commas. */
function listOf(selector) {
  const parts = [""];
  let depth = 0;
  for (const char of selector) {
    if (char === "(" || char === "[") depth += 1;
    else if (char === ")" || char === "]") depth -= 1;
    if (char === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim());
}

const declaredIn = (atRules, name) => atRules.some((rule) => rule.includes(name));

/** What a selector says outside `[...]` and `:not(...)`: a class named there only narrows what it leaves out. */
const withoutGuards = (selector) => selector.replace(/\[[^\]]*\]/gu, "").replace(/:not\((?:[^()]|\([^()]*\))*\)/giu, "");

/** The type name of what the selector styles (`button` in `nav > button:hover`), when no class or id narrows it. */
function elementOf(selector) {
  // The app already steps round the kit's field here, which was the advice before the layers.
  if (/:not\([^)]*field__input/u.test(selector)) return undefined;
  const open = withoutGuards(selector);
  if (/[.#&%$]/u.test(open) || open.startsWith(":where(")) return undefined;
  const subject = open.replace(/\((?:[^()]|\([^()]*\))*\)/gu, "").trim().split(/[\s>+~]+/u).at(-1);
  return /^[a-z][a-z0-9]*(?![\w-])/iu.exec(subject)?.[0];
}

const isElementRule = (selector) => {
  const name = elementOf(selector);
  return name !== undefined && !PAGE_TAGS.test(name);
};

function checkAppWide({ value, scoped, selectors, atRules, first, rule }) {
  // Once per block, at its first property. A rule in any cascade layer loses to the kit's unlayered CSS.
  if (scoped || !first || declaredIn(atRules, "keyframes") || atRules.some((at) => /^@layer\b/iu.test(at))) return [];
  const parts = listOf(selectors.join(" "));
  // Moved only when the whole list is about elements, and never out of a rule it is nested in.
  const layer = rule !== undefined && selectors.length === 1 && parts.every((part) => elementOf(part) !== undefined);
  for (const selector of parts) {
    const finding = { index: 0, length: value.length, data: { selector } };
    if (isElementRule(selector)) return [{ ...finding, messageId: "element", layer, task: true }];
    if (/^\.[a-z]+(?::[\w-]+)*$/u.test(selector)) return [{ ...finding, messageId: "word" }];
    // The text field inside a kit or Vuetify field is a bare `input` too, drawn by the box around it.
    if (/(?:^|[\s,(>])(?:input|textarea)(?![\w-])(?!\.|\[)(?!:not\([^)]*field__input)/u.test(selector)) return [{ ...finding, messageId: "inner" }];
  }
  return [];
}

// ---- too wide for a phone --------------------------------------------------------------------------------------------

/** Never repaired: `100%` is the width of the box around, which for a popover is often a small button. */
const WIDE_ONLY = /^@(?:media|container)\b.*(?:min-width|width\s*>=?|<=?\s*width)/iu;

function checkWidth({ prop, value, selectors, atRules, siblings }, _options, all) {
  // Under a "from this width up" query the phone never sees the value.
  if (atRules.some((rule) => WIDE_ONLY.test(rule))) return [];
  if (/^grid-template(?:-columns)?$|^grid-auto-columns$/u.test(prop)) return checkTracks(value);
  if (!/^(?:min-)?(?:width|inline-size)$/u.test(prop)) return [];
  const selector = selectors.at(-1) ?? "";
  // A cell or table is as wide as its columns and scrolls in its own box; a percentage means something else there.
  if (/(?:^|[\s>.(])(?:t[dhr]|col|table)\b|table|column|cell/iu.test(selector)) return [];
  const whole = /^(\d*\.?\d+)(px|rem|vw)$/iu.exec(value);
  if (whole === null) return [];
  const finding = { index: 0, length: value.length, data: { raw: value } };
  if (whole[2].toLowerCase() === "vw") return whole[1] === "100" ? [{ ...finding, messageId: "fullView" }] : [];
  if (toPx(whole[1], whole[2]) <= PHONE_PX) return [];
  const capped = siblings.some((other) => /^max-(?:width|inline-size)$/u.test(other.prop) && /%|vw|vi|min\(/u.test(other.value));
  if (!prop.startsWith("min-")) return capped ? [] : [{ ...finding, messageId: "wide" }];
  // A least width inside a box that scrolls by itself is how a wide picture or grid stays readable; which box that is
  // cannot be read from the CSS, so a file with one is left alone, and elsewhere a person decides.
  if (all.some((other) => /^overflow(?:-x|-inline)?$/u.test(other.prop) && /\b(?:auto|scroll)\b/u.test(other.value))) return [];
  return [{ ...finding, messageId: "wide" }];
}

function checkTracks(value) {
  const found = [];
  for (const match of value.matchAll(/minmax\(\s*(\d*\.?\d+)(px|rem)\s*,/giu)) {
    if (toPx(match[1], match[2]) <= PHONE_PX) continue;
    const raw = `${match[1]}${match[2]}`;
    found.push({ index: match.index + match[0].indexOf(raw), length: raw.length, messageId: "wide", data: { raw } });
  }
  return found;
}

// ---- focus -----------------------------------------------------------------------------------------------------------

/** `main`, a heading or `tabindex="-1"` gets focus from a script, after a page change; the keyboard never stops there. */
const SCRIPT_FOCUS = /(?:^|[\s,>])(?:main|h[1-6])(?::focus)|\[tabindex=\s*(?:-1)?\s*\]/u;

function checkFocus({ prop, value, selectors, inline }, _options, all) {
  if (prop !== "outline" && prop !== "outline-style") return [];
  const selector = selectors.join(" ");
  if (/^(?:none|0(?:px)?)(?:\s*!important)?$/iu.test(value)) {
    // `:focus:not(:focus-visible)` keeps the ring for the keyboard.
    if (/:not\(\s*:focus-visible\s*\)/u.test(selector) || SCRIPT_FOCUS.test(selector)) return [];
    // `.x:focus { outline: none }` next to a `.x:focus-visible` rule draws the ring there.
    const own = /([^\s,>]+):focus$/u.exec(selector)?.[1];
    if (own !== undefined && all.some((other) => other.selectors.join(" ").includes(`${own}:focus-visible`))) return [];
    return [{ index: 0, length: value.length, messageId: "noRing" }];
  }
  if (inline || prop !== "outline" || !/:focus(?:-visible|-within)?\b/u.test(selector) || /--(?:ui-)?focus-ring/u.test(value)) return [];
  // The masked value would lose a string, but an outline has none.
  const important = /\s*!important$/iu.exec(value)?.[0] ?? "";
  const ring = value.slice(0, value.length - important.length);
  return [{ index: 0, length: value.length, messageId: "ownRing", fix: `var(--focus-ring, ${ring})${important}` }];
}

// ---- the kit's own parts ---------------------------------------------------------------------------------------------

function checkOverride({ value, selectors, first, siblings, rule }) {
  // Once per block, at its first property: a block that only sets the part's variables is the way to change it.
  if (!first) return [];
  const selector = listOf(selectors.join(" ")).find((part) => /\.ui-[a-z]/u.test(withoutGuards(part)));
  if (selector === undefined) return [];
  const forced = siblings.some((other) => /!important$/iu.test(other.value));
  return [{ index: 0, length: value.length, messageId: forced ? "forced" : "override", task: true, data: { selector }, remove: rule !== undefined }];
}

const text = (node) => node.type === "VText" && node.value.trim() !== "";
const says = (node) => node.type === "VExpressionContainer" && node.expression !== null;

/**
 * A button that only says a fixed word ("Save", `t('save')`) is the kit's button; one that shows a picture, a game
 * field or a row of data is the app's own part.
 */
function saysOneWord(node, sourceCode) {
  const inside = node.children.filter((child) => child.type !== "VText" || text(child));
  if (inside.length === 0 || !inside.every((child) => text(child) || says(child))) return false;
  return inside.some((child) => text(child) || /^\{\{[\s\S]*(?<![\w.])\$?t\(/u.test(sourceCode.text.slice(...child.range)));
}

/** Template rule: a native control with no class of the kit. It needs vue-eslint-parser, as every `.vue` file does. */
const ownControl = {
  meta: {
    type: "suggestion",
    docs: { description: "use the kit's button, select, table and dialog instead of a native one with an own style" },
    schema: [],
    messages: { own: "Own <{{ tag }}>: use {{ instead }} from @evocaslab/ui, or give it the kit's `ui-…` class." },
  },
  create(context) {
    const { sourceCode } = context;
    const define = sourceCode.parserServices.defineTemplateBodyVisitor;
    if (define === undefined) return {};
    const instead = {
      button: "`UiActionButton`",
      select: "`UiSelectField`",
      table: "`UiDataTable` or `UiListView`",
      dialog: "`UiFormDialog`, `UiConfirmDialog` or `UiNativeConfirmDialog`",
    };
    return define({
      VElement(node) {
        const tag = node.rawName;
        if (!Object.hasOwn(instead, tag) || (tag === "button" && !saysOneWord(node, sourceCode))) return;
        const classes = node.startTag.attributes
          .filter((a) => (a.directive ? a.key.name.name === "bind" && a.key.argument?.name === "class" : a.key.name === "class"))
          .map((a) => sourceCode.text.slice(...a.range))
          .join(" ");
        if (/(?<![\w-])ui-[a-z]/u.test(classes) || excused(sourceCode, node.range[0])) return;
        context.report({ loc: node.startTag.loc, messageId: "own", data: { tag, instead: instead[tag] } });
      },
    });
  },
};

// ---- local copies of kit exports -------------------------------------------------------------------------------------

let cachedKitExports;
function parseExports(source) {
  const names = new Set();
  for (const match of source.matchAll(/\bexport\s+(?!type\b)\{([^}]+)\}/gu)) {
    for (const raw of match[1].split(",")) {
      const part = raw.trim();
      if (part === "" || part.startsWith("type ")) continue;
      const alias = /\bas\s+(\w+)$/u.exec(part);
      names.add(alias ? alias[1] : part);
    }
  }
  return [...names].sort();
}

/** Runtime export names of `@evocaslab/ui`, read from `src/index.ts`. A file that cannot be read throws: the rule would else find nothing and say nothing. */
export function kitExports() {
  cachedKitExports ??= parseExports(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../index.ts"), "utf8"));
  return cachedKitExports;
}

const IMPORTS_KIT = /\b(?:import|export)\b[^"';]*\bfrom\s*["']@evocaslab\/ui(?:\/[^"']*)?["']|\bimport\s*\(\s*["']@evocaslab\/ui(?:\/[^"']*)?["']\s*\)/u;
const LOCAL_FN = /^[ \t]*(?:export\s+(?:default\s+)?)?(?:(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\b|const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*(?::[^=]+)?=>|[A-Za-z_$][\w$]*\s*=>))/gmu;

const noLocalTwin = {
  meta: {
    type: "suggestion",
    docs: { description: "do not keep a local component or function with the same name as a kit export" },
    schema: [{ type: "object", properties: { exports: { type: "array", items: { type: "string" } } }, additionalProperties: false }],
    messages: {
      component: "Local component `{{ name }}` has the same name as a @evocaslab/ui export: import it from @evocaslab/ui, rename it, or add `look-ok: why`.",
      fn: "Local function `{{ name }}` has the same name as a @evocaslab/ui export: import it from @evocaslab/ui, rename it, or add `look-ok: why`.",
    },
  },
  create(context) {
    const { sourceCode } = context;
    const names = new Set(context.options[0]?.exports ?? kitExports());
    if (names.size === 0 || IMPORTS_KIT.test(sourceCode.text)) return {};
    return {
      Program() {
        const file = context.filename.split(/[\\/]/u).at(-1) ?? "";
        const isVue = /\.vue$/iu.test(file);
        if (isVue) {
          const name = file.slice(0, -4);
          if (names.has(name) && !sourceCode.lines.slice(0, 3).some((line) => excuses(line, false))) {
            context.report({ loc: { start: { line: 1, column: 0 }, end: { line: 1, column: 0 } }, messageId: "component", data: { name } });
          }
        }
        const blocks = isVue
          ? [...sourceCode.text.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script\b[^>]*>/giu)].map((m) => ({ text: m[2], offset: m.index + m[1].length }))
          : [{ text: sourceCode.text, offset: 0 }];
        for (const block of blocks) {
          for (const match of block.text.matchAll(LOCAL_FN)) {
            const name = match[1] ?? match[2];
            if (!names.has(name)) continue;
            const at = block.offset + match.index + match[0].indexOf(name);
            if (excused(sourceCode, at)) continue;
            const loc = { start: sourceCode.getLocFromIndex(at), end: sourceCode.getLocFromIndex(at + name.length) };
            context.report({ loc, messageId: "fn", data: { name } });
          }
        }
      },
    };
  },
};

const FIELD = /^(?:input|textarea|select|(?:v|ui)-?(?:text|select|combobox|autocomplete|number|password|date|file)[\w-]*)$/iu;

/** Template rule: `autofocus` runs when the part is mounted, which may be while the person already types elsewhere. */
const autofocus = {
  meta: {
    type: "suggestion",
    docs: { description: "focus moves when the person did something, not when a part appears" },
    schema: [],
    messages: { steals: "`autofocus` takes the focus from a field in use when this part appears late: move it on open, or say why it is safe (`look-ok: why`)." },
  },
  create(context) {
    const { sourceCode } = context;
    const define = sourceCode.parserServices.defineTemplateBodyVisitor;
    if (define === undefined) return {};
    let fields = 0;
    const found = [];
    const inDialog = (node) => {
      for (let up = node.parent; up; up = up.parent) if (up.type === "VElement" && /dialog/iu.test(up.rawName)) return true;
      return false;
    };
    const isAutofocus = (a) => (a.directive ? a.key.name.name === "bind" && a.key.argument?.name === "autofocus" : a.key.name === "autofocus");
    return define({
      VElement(node) {
        if (FIELD.test(node.rawName)) fields += 1;
        const attribute = node.startTag.attributes.find(isAutofocus);
        if (attribute !== undefined && !excused(sourceCode, node.range[0]) && !excused(sourceCode, attribute.range[0])) found.push({ node, attribute });
      },
      "VElement:exit"(node) {
        if (node.parent.type !== "VDocumentFragment") return;
        for (const one of found) {
          // The only field of a dialog: opening it is what the person did.
          if (fields > 1 || !inDialog(one.node)) context.report({ loc: one.attribute.loc, messageId: "steals" });
        }
      },
    });
  },
};

// ---- text classes Vuetify 4 dropped ----------------------------------------------------------------------------------

/**
 * Vuetify 4 has none of these and says nothing: the text falls back to the browser's size. A class after a `.` is a
 * selector, which is not a use of the class.
 */
const DROPPED_TEXT = /(?<![\w.-])text-(?:(?:sm|md|lg|xl|xxl)-)?(?:h[1-6]|subtitle-[12]|body-[12]|caption|button|overline)(?![\w-])/gu;

const noDroppedTextClass = {
  meta: {
    type: "problem",
    docs: { description: "a text class must exist in the app's Vuetify" },
    schema: [],
    messages: {
      dropped:
        "`{{ name }}` is not in Vuetify 4, so the text falls back to the browser's size: use `ui-text-title`, `ui-text-section`, `ui-text-group`, `ui-text` or `ui-text-small` from `@evocaslab/ui/look.css`.",
    },
  },
  create(context) {
    const { sourceCode } = context;
    return {
      Program() {
        for (const match of sourceCode.text.matchAll(DROPPED_TEXT)) {
          if (excused(sourceCode, match.index)) continue;
          const loc = { start: sourceCode.getLocFromIndex(match.index), end: sourceCode.getLocFromIndex(match.index + match[0].length) };
          context.report({ loc, messageId: "dropped", data: { name: match[0] } });
        }
      },
    };
  },
};

/** Readers of `.previousData` that never check `isPrevious` / `state` / `UiLoadSection` / `inert` / `aria-busy`. */
const PREVIOUS_DATA_READ = /\.previousData\b/gu;
const PREVIOUS_DATA_GUARD = /\b(?:isPrevious|isPlaceholderData|UiLoadSection|inert)\b|aria-busy/u;

const noUncheckedPreviousData = {
  meta: {
    type: "problem",
    docs: { description: "previousData must only be read behind its flag or inside an inert/busy region" },
    schema: [],
    messages: {
      unchecked:
        "`.previousData` is read without checking `isPrevious` or wrapping in `UiLoadSection`, `inert` or `aria-busy`: mark old data so it cannot look current.",
    },
  },
  create(context) {
    const { sourceCode } = context;
    return {
      Program() {
        if (PREVIOUS_DATA_GUARD.test(sourceCode.text)) return;
        for (const match of sourceCode.text.matchAll(PREVIOUS_DATA_READ)) {
          if (excused(sourceCode, match.index)) continue;
          const loc = { start: sourceCode.getLocFromIndex(match.index), end: sourceCode.getLocFromIndex(match.index + match[0].length) };
          context.report({ loc, messageId: "unchecked" });
        }
      },
    };
  },
};

// ---- the plugin ------------------------------------------------------------------------------------------------------

const rules = {
  "no-raw-colour": cssRule({
    description: "a colour comes from a token, so it follows the theme",
    schema: [{ type: "object", properties: { colours: { type: "object", additionalProperties: { type: "string" } } }, additionalProperties: false }],
    messages: {
      named: "{{ raw }} is this app's `{{ name }}`: use the name, so dark mode changes it, for the text and its ground together.",
      raw: "{{ raw }} stays the same in dark mode: use a colour role such as `var(--ui-ink)`, `--ui-surface` or `--ui-primary`.",
      shadow: "Own shadow colour: use `var(--ui-shadow-raised)` or `var(--ui-shadow-overlay)`.",
    },
    check: checkColour,
  }),
  "spacing-scale": cssRule({
    description: "margins, paddings and gaps are steps of one scale",
    schema: [{ type: "object", properties: { imported: { type: "boolean" }, steps: { type: "array", items: { type: "array" } } }, additionalProperties: false }],
    messages: {
      onScale: "{{ raw }} is the step `{{ name }}`.",
      offScale: "{{ raw }} is between two steps: choose {{ names }}.",
    },
    check: checkSpace,
  }),
  "columns-shrink": cssRule({
    description: "a grid column may get narrower than its content",
    messages: {
      column: "{{ raw }} is never narrower than its longest word or field and pushes a phone page wide: `minmax(0, {{ raw }})`.",
      oneColumn: "A grid without columns is as wide as its widest field: add `grid-template-columns: minmax(0, 1fr)`.",
    },
    check: checkColumns,
  }),
  "no-faded-text": cssRule({
    description: "secondary text stays readable (4.5:1) in both themes",
    messages: { faded: "{{ raw }} makes text too faint in one of the themes: use `var(--ui-muted)`, which is a tested pair." },
    check: checkFaded,
    namedToo: true,
  }),
  "no-app-wide-style": cssRule({
    description: "an unscoped style names one part, not every button or every `.card`",
    messages: {
      element: `\`{{ selector }}\` styles every such element, inside the kit's parts too: put it in \`@layer app-base\` (import \`@evocaslab/ui/layers.css\` first), where the kit wins. To change a part of the kit, ${ALLOWED}.`,
      word: "`{{ selector }}` is a word any component may use and gets this style too: use a scoped block or a name such as `.orders-card`.",
      inner: "This also hits the text field inside a kit or Vuetify field: put the rule in `@layer app-base` or add `:not(.v-field__input, .ui-field__input)`.",
    },
    check: checkAppWide,
  }),
  "radius-token": cssRule({
    description: "corners come from the radius tokens",
    messages: {
      pill: "{{ raw }} is a pill: use `var(--ui-chip-radius)`.",
      corner: "{{ raw }} corner: use `--ui-control-radius` for a control, `--ui-card-radius` for a card, `--ui-inner-radius-min` inside one.",
    },
    check: checkRadius,
  }),
  "phone-width": cssRule({
    description: "nothing is wider than a 320 px phone",
    messages: {
      wide: "{{ raw }} is wider than a phone and makes the page scroll sideways: `min({{ raw }}, 100%)`, or `100vw` less the margins in a popover.",
      fullView: "100vw counts the scroll bar and scrolls sideways: use 100%.",
    },
    check: checkWidth,
  }),
  "focus-ring": cssRule({
    description: "one focus ring everywhere, never none",
    messages: {
      noRing: "This hides where the keyboard is: remove it, or use the shared ring (`@evocaslab/ui/focus.css`).",
      ownRing: "Own focus ring: use `var(--focus-ring)`.",
    },
    check: checkFocus,
  }),
  "no-kit-override": cssRule({
    description: "a part of the kit is changed in the kit, not forced from outside",
    messages: {
      override: `\`{{ selector }}\` restyles a part of the kit and breaks at its next update: ${ALLOWED}.`,
      forced: `\`!important\` on \`{{ selector }}\` breaks at the next update: ${ALLOWED}.`,
      remove: "Remove this rule, so the kit's look returns.",
    },
    check: checkOverride,
    suggests: true,
  }),
  "no-dropped-text-class": noDroppedTextClass,
  "no-unchecked-previous-data": noUncheckedPreviousData,
  "no-own-control": ownControl,
  "no-local-twin": noLocalTwin,
  "no-autofocus": autofocus,
};

/** ESLint reads JavaScript; a stylesheet becomes an empty program that keeps its text. */
export const cssParser = {
  meta: { name: "@evocaslab/ui/lint/css", version: "1" },
  parseForESLint(text) {
    const lines = text.split("\n");
    const loc = { start: { line: 1, column: 0 }, end: { line: lines.length, column: lines.at(-1).length } };
    return { ast: { type: "Program", body: [], sourceType: "module", tokens: [], comments: [], range: [0, text.length], loc }, visitorKeys: { Program: [] } };
  },
};

export const plugin = { meta: { name: "@evocaslab/ui/lint" }, rules };

/**
 * The flat config of the look rules. Give it the app's Vue parser (`vue-eslint-parser`) and the text
 * of the app's token stylesheet, whose names the colour findings and the spacing repairs use.
 */
export function lookConfig({ vueParser, tokens = "", spacingImported = false, ignores = [], vuetify = 4 }) {
  // Vuetify 3 has these classes, so an app on it keeps them.
  const dropped = vuetify === 3 ? {} : { "ui-look/no-dropped-text-class": "error" };
  const on = {
    "ui-look/no-raw-colour": ["error", { colours: coloursFrom(tokens) }],
    "ui-look/spacing-scale": ["error", { imported: spacingImported, steps: stepsFrom(tokens) }],
    "ui-look/columns-shrink": "error",
    "ui-look/no-faded-text": "error",
    "ui-look/no-app-wide-style": "error",
    "ui-look/radius-token": "error",
    "ui-look/phone-width": "error",
    "ui-look/focus-ring": "error",
    "ui-look/no-kit-override": "error",
  };
  // An `eslint-disable` comment would excuse without a reason: `look-ok` is the only way.
  const shared = { plugins: { "ui-look": plugin }, linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: "off" } };
  return [
    { ignores: ["**/dist/**", "**/generated/**", ...ignores] },
    { ...shared, files: ["**/*.vue"], languageOptions: { parser: vueParser, parserOptions: { parser: false } }, rules: { ...on, ...dropped, "ui-look/no-own-control": "error", "ui-look/no-autofocus": "error", "ui-look/no-local-twin": "error", "ui-look/no-unchecked-previous-data": "error" } },
    { ...shared, files: ["**/*.css", "**/*.scss"], languageOptions: { parser: cssParser }, rules: on },
    // Class names, local twins and previous-data reads also sit in scripts (Vuetify defaults, column lists, composables): the text is read as it is, never parsed.
    { ...shared, files: ["**/*.{js,ts}"], languageOptions: { parser: cssParser }, rules: { ...dropped, "ui-look/no-local-twin": "error", "ui-look/no-unchecked-previous-data": "error" } },
  ];
}
