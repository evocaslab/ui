// The look rules (`@evocaslab/ui/lint`) through the real ESLint: each fires on the fault, repairs it as promised and is
// quiet on the repaired text. The cases are faults that apps really shipped.
import { ESLint } from "eslint";
import vue from "eslint-plugin-vue";
import type { Linter } from "eslint";
import { describe, expect, it } from "vitest";

import { coloursFrom, lookConfig, stepsFrom } from "../src/lint/index.js";
import { maskCss } from "../src/lint/scanCss.js";

const vueParser = vue.configs["flat/base"].map((config) => (config as Linter.Config).languageOptions?.parser).find((parser) => parser !== undefined);
if (vueParser === undefined) throw new Error("eslint-plugin-vue brings no parser");

async function lint(text: string, { file = "src/a.vue", tokens = "", fix = false } = {}) {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: lookConfig({ vueParser: vueParser as Linter.Parser, tokens }), fix });
  const [result] = await eslint.lintText(text, { filePath: file });
  return { rules: (result?.messages ?? []).map((m) => (m.ruleId ?? m.message).replace("ui-look/", "")), messages: (result?.messages ?? []).map((m) => m.message), output: result?.output ?? text };
}
const scoped = (css: string) => `<template><p>x</p></template>\n<style scoped>\n${css}\n</style>\n`;

describe("the CSS mask", () => {
  // Quadratic scanning takes minutes on these and fails the test's time limit.
  it.each([`"${'\\"'.repeat(200_000)}`, `'${"\\'".repeat(200_000)}`, "url(".repeat(200_000)])("reads an open string or url in one pass (%#)", (css) => {
    expect(maskCss(css)).toBe(" ".repeat(css.length));
  });

  it("keeps a quoted url's brackets and the offsets", () => {
    expect(maskCss('a: url("x)") y')).toBe("a: url(    ) y");
  });
});

describe("repairs", () => {
  const cases: [name: string, css: string, repaired: string][] = [
    ["columns-shrink", ".form { grid-template-columns: 1fr repeat(2, 2fr); }", ".form { grid-template-columns: minmax(0, 1fr) repeat(2, minmax(0, 2fr)); }"],
    ["columns-shrink", ".form {\n  display: grid;\n  color: inherit;\n}", ".form {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  color: inherit;\n}"],
    ["spacing-scale", ".a { margin: -8px; }", ".a { margin: calc(-1 * var(--ui-space-2, 0.5rem)); }"],
    ["radius-token", ".a { border-radius: 999px; }", ".a { border-radius: var(--ui-chip-radius, 999px); }"],
    ["focus-ring", ".a:focus-visible { outline: 3px solid var(--x); }", ".a:focus-visible { outline: var(--focus-ring, 3px solid var(--x)); }"],
  ];
  it.each(cases)("%s: %s", async (rule, css, repaired) => {
    expect(new Set((await lint(scoped(css))).rules)).toEqual(new Set([rule]));
    expect((await lint(scoped(css), { fix: true })).output).toBe(scoped(repaired));
    expect((await lint(scoped(repaired))).rules).toEqual([]);
  });

  it("uses the app's own steps", async () => {
    const tokens = ":root { --space-1: 4px; --space-2: 8px; --space-3: 12px; }";
    const { output } = await lint(scoped(".a { padding: 0.5rem; }"), { tokens, fix: true });
    expect(output).toBe(scoped(".a { padding: var(--space-2); }"));
  });
});

describe("reports without a repair", () => {
  it("names the app's colour only where the name fits, and leaves the text to a person", async () => {
    // Text that follows the theme on a ground that does not is unreadable in dark mode.
    const css = ".popup { background: #fafafa; color: #1F2937; }";
    const tokens = ":root { --ink: #1f2937; }";
    const { output, messages } = await lint(scoped(css), { tokens, fix: true });
    expect(output).toBe(scoped(css));
    expect(messages.map((message) => message.includes("`--ink`"))).toEqual([false, true]);
    expect((await lint(scoped(".a { background: #1f2937; }"), { tokens })).messages[0]).not.toContain("`--ink`");
  });

  it.each([
    ["no-raw-colour", ".a { border: 1px solid rgb(128 128 128 / 30%); }"],
    ["no-raw-colour", ".a { color: white; }"],
    // 100% of a small box around a popover is a few pixels.
    ["phone-width", ".popover { position: absolute; width: 400px; }"],
    ["phone-width", ".a { grid-template-columns: repeat(auto-fill, minmax(320px, max-content)); }"],
    ["phone-width", ".a { width: 100vw; }"],
    ["spacing-scale", ".a { gap: 0.4rem; }"],
    ["radius-token", ".a { border-radius: 8px; }"],
    ["no-faded-text", ".a { --ink-soft: color-mix(in srgb, var(--ink) 62%, transparent); }"],
    ["no-faded-text", ".a-hint { opacity: 0.75; }"],
    ["focus-ring", ".a:focus { outline: none; }"],
    ["no-kit-override", ".a :deep(.ui-chip) { height: 2rem !important; }"],
  ])("%s: %s", async (rule, css) => {
    const { rules, output } = await lint(scoped(css), { fix: true });
    expect(rules).toEqual([rule]);
    expect(output).toBe(scoped(css));
  });

  it("an app-wide style on an element, a one-word class or the field inside a field", async () => {
    const css = "button { margin: 0 }\n.step { margin: 0 }\n.app :is(textarea):focus-visible { margin: 0 }\n.app-step, :root, body { margin: 0 }\n.app textarea:not(.v-field__input) { margin: 0 }\n@keyframes a { to { margin: 0 } }";
    expect((await lint(css, { file: "src/app.css" })).rules).toEqual(["no-app-wide-style", "no-app-wide-style", "no-app-wide-style"]);
    expect((await lint(scoped(css))).rules).toEqual([]);
  });

  it("a button that only says a word, not one that shows something", async () => {
    const template = `<template><div><button>Save</button><button>{{ t("save") }}</button><button class="ui-btn">Save</button><button>{{ digit }}</button><button><img src="a.png" alt="A" /></button></div></template>`;
    expect((await lint(template)).rules).toEqual(["no-own-control", "no-own-control"]);
  });

  it("autofocus beside other fields, not on the only field of a dialog", async () => {
    expect((await lint(`<template><v-dialog><v-text-field autofocus /><v-textarea /></v-dialog></template>`)).rules).toEqual(["no-autofocus"]);
    expect((await lint(`<template><v-dialog><v-text-field autofocus /></v-dialog></template>`)).rules).toEqual([]);
    expect((await lint(`<template><v-text-field :autofocus="first" /></template>`)).rules).toEqual(["no-autofocus"]);
  });
});

describe("quiet", () => {
  it.each([
    ["a fallback inside var()", ".a { color: var(--x, #fff); }"],
    ["a definition of a name", ".a { --x: #fff; --pad: 8px; }"],
    ["print", "@media print { .a { color: #000; } }"],
    ["a mask", ".a { mask-image: linear-gradient(#000, transparent); }"],
    ["comments and strings", '.a { /* color: #fff; */ content: "#fff 8px"; }'],
    ["a hairline", ".a { margin: 1px; }"],
    ["a QR code", ".qr-box { background: #fff; }"],
    ["a wide value for wide screens only", "@media (min-width: 900px) { .a { width: 600px; } }"],
    ["a table in its scroll box", ".box { overflow-x: auto; } .grid { min-width: 640px; }"],
    ["a circle that centres its icon", ".a { display: grid; place-items: center; }"],
    ["columns set in another rule", ".a { display: grid; } @media (min-width: 900px) { .a { grid-template-columns: auto auto; } }"],
    ["focus set by a script", "main:focus { outline: none; }"],
    ["a ring kept for the keyboard", ".a:focus { outline: none; } .a:focus-visible { outline: var(--focus-ring); }"],
  ])("%s", async (_name, css) => {
    expect((await lint(scoped(css))).rules).toEqual([]);
  });

  it("an excuse counts only with a reason", async () => {
    expect((await lint(scoped(".a { color: #fff; } /* look-ok: drawn over a photo */"))).rules).toEqual([]);
    expect((await lint(scoped("/* look-ok: drawn over a photo */\n.a { color: #fff; }"))).rules).toEqual([]);
    expect((await lint(scoped(".a { color: #fff; } /* look-ok: */"))).rules).toEqual(["no-raw-colour"]);
  });
});

describe("the app's tokens", () => {
  it("names only light colours with one name, never white or black", () => {
    const css = `:root { --a: #abc; --b: #111111; --c: #111; --d: #fff; } :root[data-theme="dark"] { --e: #222222; }`;
    expect(coloursFrom(css)).toEqual({ "#aabbcc": "--a" });
  });

  it("reads the steps, also from a .vue file", () => {
    const css = ":root { --space-3: 0.75rem; --space-1: 4px; --space-2: 0.5rem; --width-1: 9px; }";
    const steps = [["--space-1", 4], ["--space-2", 8], ["--space-3", 12]];
    expect(stepsFrom(css)).toEqual(steps);
    expect(stepsFrom(`<style>${css}</style>`)).toEqual(steps);
  });
});

describe("text classes Vuetify 4 dropped", () => {
  // The known-bad example: what a Vuetify 3 page looks like after the upgrade.
  const bad = `<template><h1 class="text-h5">x</h1><v-list-item title-class="text-subtitle-1" :class="{ 'text-md-body-2': small }" /></template>`;

  it("fails on each, in a template, a bound class and a script file", async () => {
    expect((await lint(bad)).rules).toEqual(["no-dropped-text-class", "no-dropped-text-class", "no-dropped-text-class"]);
    expect((await lint(bad)).messages[0]).toContain("`text-h5`");
    expect((await lint(`export const title = "text-h6 mb-2";`, { file: "src/columns.ts" })).rules).toEqual(["no-dropped-text-class"]);
  });

  it("is quiet on the classes that exist, on a selector, on longer words and with a reason", async () => {
    const good = `<template><p class="ui-text-title text-headline-small text-body-large text-center text-buttons">x</p></template>`;
    expect((await lint(good)).rules).toEqual([]);
    expect((await lint(scoped(".a :deep(.text-h5) { color: inherit; }"))).rules).toEqual([]);
    expect((await lint(`<template>\n<!-- look-ok: the name of a test id -->\n<p data-testid="text-button">x</p>\n</template>`)).rules).toEqual([]);
  });

  it("is off for an app on Vuetify 3", async () => {
    const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: lookConfig({ vueParser: vueParser as Linter.Parser, vuetify: 3 }) });
    const [result] = await eslint.lintText(bad, { filePath: "src/a.vue" });
    expect(result?.messages).toEqual([]);
  });
});
