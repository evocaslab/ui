// The look rules (`@evocaslab/ui/lint`) through the real ESLint: each fires on the fault, repairs it as promised and is
// quiet on the repaired text. The cases are faults that apps really shipped.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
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
  return {
    rules: (result?.messages ?? []).map((m) => (m.ruleId ?? m.message).replace("ui-look/", "")),
    messages: (result?.messages ?? []).map((m) => m.message),
    suggestions: (result?.messages ?? []).flatMap((m) => m.suggestions ?? []),
    output: result?.output ?? text,
  };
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
    ["no-kit-override", ".a .ui-list__btn { background: none; color: inherit; }"],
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

  it.each(["button:not(.v-btn)", "button:hover:not(:disabled)", 'input[type="checkbox"]', "nav a", "ul > li", "a, button"])(
    "moves the element rule `%s` into app-base, after which it passes",
    async (selector) => {
      const css = `${selector} {\n  color: inherit;\n}\n`;
      const moved = `@layer app-base {\n  ${selector} {\n    color: inherit;\n  }\n}\n`;
      const file = "src/app.css";
      expect((await lint(css, { file })).rules).toEqual(["no-app-wide-style"]);
      expect((await lint(css, { file, fix: true })).output).toBe(moved);
      expect((await lint(moved, { file })).rules).toEqual([]);
    },
  );

  it("moves an element rule inside its query and inside a `.vue` file", async () => {
    const vue = "<template><p>x</p></template>\n<style>\n@media (min-width: 900px) {\n  a { color: inherit; }\n}\n</style>\n";
    const { output } = await lint(vue, { fix: true });
    expect(output).toBe("<template><p>x</p></template>\n<style>\n@media (min-width: 900px) {\n  @layer app-base {\n    a { color: inherit; }\n  }\n}\n</style>\n");
  });

  it.each(["button, .orders-card", ".toolbar input", ".card"])("does not move `%s`: it is not only about elements", async (selector) => {
    const css = `${selector} { color: inherit; }`;
    const { rules, output } = await lint(css, { file: "src/app.css", fix: true });
    expect(rules).toEqual(["no-app-wide-style"]);
    expect(output).toBe(css);
  });

  it.each([".orders button", ":where(button)", "input:not(.v-field__input, .ui-field__input)", "@layer base { button { color: inherit; } }", "html, body"])(
    "is quiet on `%s`",
    async (css) => {
      expect((await lint(css.includes("{") ? css : `${css} { color: inherit; }`, { file: "src/app.css" })).rules).toEqual([]);
    },
  );

  it("any rule on a part of the kit is reported, with the removal of the rule on offer", async () => {
    const css = ".app-a { color: inherit; }\n.ui-list__btn { color: inherit; }\n.app-b { color: inherit; }\n";
    const { rules, output, suggestions } = await lint(css, { file: "src/app.css", fix: true });
    expect(rules).toEqual(["no-kit-override"]);
    // A suggestion, never applied by `--fix`: whether the rule may go is for a person to say.
    expect(output).toBe(css);
    const [fix] = suggestions.map((suggestion) => suggestion.fix);
    expect(fix === undefined ? undefined : css.slice(0, fix.range[0]) + fix.text + css.slice(fix.range[1])).toBe(".app-a { color: inherit; }\n\n.app-b { color: inherit; }\n");
  });

  it("is quiet on a part's variables, and on a rule that only steps round a part", async () => {
    expect((await lint(".ui-list { --ui-list-row-height: 3rem; }\n.x input:not(.ui-field__input) { color: inherit; }", { file: "src/app.css" })).rules).toEqual([]);
  });

  it("a button that only says a word, not one that shows something", async () => {
    const template = `<template><div><button>Save</button><button>{{ t("save") }}</button><button class="ui-btn">Save</button><button>{{ digit }}</button><button><img src="a.png" alt="A" /></button></div></template>`;
    expect((await lint(template)).rules).toEqual(["no-own-control", "no-own-control"]);
  });

  it("reports own table and dialog with the kit parts to use instead", async () => {
    const bad = `<template><div><table><tr><td>x</td></tr></table><dialog><p>x</p></dialog></div></template>`;
    const { rules, messages } = await lint(bad);
    expect(rules).toEqual(["no-own-control", "no-own-control"]);
    expect(messages[0]).toContain("UiDataTable");
    expect(messages[0]).toContain("UiListView");
    expect(messages[1]).toContain("UiFormDialog");
    expect(messages[1]).toContain("UiConfirmDialog");
    expect(messages[1]).toContain("UiNativeConfirmDialog");

    const good = `<template><div><table class="ui-table"><tr><td>x</td></tr></table>\n<!-- look-ok: native popover demo -->\n<dialog><p>x</p></dialog></div></template>`;
    expect((await lint(good)).rules).toEqual([]);
  });

  it("reports local components and functions named like kit exports, unless they import the kit or give a reason", async () => {
    const badComponent = await lint(`<template><p>own</p></template>\n`, { file: "src/components/UiDataTable.vue" });
    expect(badComponent.rules).toEqual(["no-local-twin"]);
    expect(badComponent.messages[0]).toContain("`UiDataTable`");

    const badFn = await lint(`export function copyText(s: string) { return s; }\nconst formatDate = (d: string) => d;\n`, { file: "src/helpers.ts" });
    expect(badFn.rules).toEqual(["no-local-twin", "no-local-twin"]);
    expect(badFn.messages[0]).toContain("`copyText`");
    expect(badFn.messages[1]).toContain("`formatDate`");

    const badVueFn = await lint(`<script setup lang="ts">\nfunction useTheme() { return null; }\n</script>\n<template><p>x</p></template>\n`, { file: "src/AppView.vue" });
    expect(badVueFn.rules).toEqual(["no-local-twin"]);
    expect(badVueFn.messages[0]).toContain("`useTheme`");
    // HTML allows a space in the end tag.
    expect((await lint(`<script setup lang="ts">\nfunction useTheme() { return null; }\n</script >\n<template><p>x</p></template>\n`, { file: "src/AppView.vue" })).rules).toEqual(["no-local-twin"]);

    // Green: imports the kit
    expect((await lint(`<script setup lang="ts">\nimport { UiDataTable as Base } from "@evocaslab/ui";\n</script>\n<template><Base /></template>\n`, { file: "src/components/UiDataTable.vue" })).rules).toEqual([]);
    expect((await lint(`import { copyText as baseCopy } from "@evocaslab/ui/activity";\nexport function copyText(s: string) { return baseCopy(s); }\n`, { file: "src/helpers.ts" })).rules).toEqual([]);

    // Green: one-line reason
    expect((await lint(`<!-- look-ok: app-specific wrapper for print view -->\n<template><p>own</p></template>\n`, { file: "src/components/UiDataTable.vue" })).rules).toEqual([]);
    expect((await lint(`// look-ok: local helper without kit\nexport function copyText(s: string) { return s; }\n`, { file: "src/helpers.ts" })).rules).toEqual([]);
    expect((await lint(`export function copyText(s: string) { return s; } // look-ok: \n`, { file: "src/helpers.ts" })).rules).toEqual(["no-local-twin"]);

    // Green: unrelated name
    expect((await lint(`export function formatOrderCode(s: string) { return s; }\n`, { file: "src/helpers.ts" })).rules).toEqual([]);
  });

  it("reports previous data read without its flag, in scripts and components, beside the local-twin rule", async () => {
    expect((await lint(`export const rows = (s: { previousData: string[] }) => s.previousData;\n`, { file: "src/helpers.ts" })).rules).toEqual(["no-unchecked-previous-data"]);
    expect((await lint(`<template><p>{{ section.previousData }}</p></template>\n`)).rules).toEqual(["no-unchecked-previous-data"]);
    expect((await lint(`<template><div inert><p>{{ section.previousData }}</p></div></template>\n`)).rules).toEqual([]);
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

describe("painting over a part of the kit", () => {
  const override = ".ui-list__row { height: 3rem; }";
  const element = "button:not(.v-btn) { border-radius: 0; }";

  it.each([override, element])("names the allowed way: %s", async (css) => {
    const [message] = (await lint(css, { file: "src/a.css" })).messages;
    for (const way of ["brand token", "variable", "prop or slot", "library task"]) expect(message).toContain(way);
  });

  it.each([override, element])("is excused only with a reason and a library task: %s", async (css) => {
    const found = async (comment: string) => (await lint(`${comment}\n${css}`, { file: "src/a.css" })).rules.length;
    expect(await found("/* look-ok: until the part has a slot, ui#12 */")).toBe(0);
    expect(await found("/* look-ok: B-260101-taller-rows adds the variable */")).toBe(0);
    expect(await found("/* look-ok: the map needs it */")).toBe(1);
    expect(await found("/* look-ok: ui#12 */")).toBe(1);
    expect(await found("/* eslint-disable */")).toBeGreaterThan(0);
  });

  // The count is ESLint's own suppressions file, through its command line, as an app runs it.
  it("lets the recorded overrides pass and fails a new one", () => {
    const root = mkdtempSync(join(tmpdir(), "look-debt-"));
    const config = pathToFileURL(resolve("src/lint/index.js")).href;
    writeFileSync(join(root, "eslint.config.mjs"), `import { cssParser, lookConfig } from "${config}";\nexport default lookConfig({ vueParser: cssParser });\n`);
    writeFileSync(join(root, "app.css"), `${override}\n`);
    const run = (...args: string[]) =>
      spawnSync(process.execPath, [resolve("node_modules/eslint/bin/eslint.js"), "--suppressions-location", "look-debt.json", ...args, "app.css"], { cwd: root, encoding: "utf8" });
    try {
      expect(run("--suppress-all").status).toBe(0);
      expect(run().status).toBe(0);
      writeFileSync(join(root, "app.css"), `${override}\n.ui-menu { color: red; } /* look-ok: ui#12 until then */\n${override}\n`);
      expect(run().status).toBe(1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("debt file lets existing own-control and local-twin findings pass, fails new ones, and only goes down", () => {
    const root = mkdtempSync(join(tmpdir(), "look-twin-debt-"));
    const config = pathToFileURL(resolve("src/lint/index.js")).href;
    const vueParserPath = pathToFileURL(createRequire(resolve("node_modules/eslint-plugin-vue/package.json")).resolve("vue-eslint-parser")).href;
    writeFileSync(join(root, "eslint.config.mjs"), `import vueParser from "${vueParserPath}";\nimport { lookConfig } from "${config}";\nexport default lookConfig({ vueParser });\n`);
    writeFileSync(join(root, "helpers.ts"), "export function copyText(s: string) { return s; }\n");
    writeFileSync(join(root, "Old.vue"), "<template><table><tr><td>x</td></tr></table></template>\n");
    const run = (...args: string[]) =>
      spawnSync(process.execPath, [resolve("node_modules/eslint/bin/eslint.js"), "--suppressions-location", "look-debt.json", ...args, "helpers.ts", "Old.vue"], { cwd: root, encoding: "utf8" });
    try {
      expect(run("--suppress-all").status).toBe(0);
      expect(run().status).toBe(0);
      // A new finding fails.
      writeFileSync(join(root, "Old.vue"), "<template><div><table><tr><td>x</td></tr></table><dialog><p>y</p></dialog></div></template>\n");
      expect(run().status).toBe(1);
      // Fixing one finding also fails until the debt file is pruned lower.
      writeFileSync(join(root, "Old.vue"), "<template><p>clean</p></template>\n");
      expect(run().status).toBe(2);
      expect(run("--prune-suppressions").status).toBe(0);
      expect(run().status).toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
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
