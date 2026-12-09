// DESIGN.md: "Use a role or `--ui-*` variable; never write a hex colour". A raw colour in a component's CSS cannot be
// themed by the app (dark mode, brand), so every hex, rgb() or hsl() value sits inside a `var(--…, fallback)` as the
// fallback, or is a CSS system colour (Canvas, CanvasText, ...). `rgb(var(--v-theme-…))` (Vuetify's theme channels) is
// fine: the colour comes from the variable.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const RAW = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\((?!\s*\))/iu;

function styleFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return styleFiles(path);
    return /\.(?:css|vue)$/u.test(entry.name) ? [path] : [];
  });
}

function cssOf(file: string): string {
  const text = readFileSync(file, "utf8");
  const css = file.endsWith(".vue") ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)].map((m) => m[1] ?? "").join("\n") : text;
  return css.replace(/\/\*[\s\S]*?\*\//gu, "");
}

/** Remove every `var(...)` call (with nested parentheses), so what is left is what no variable can override. */
function withoutVars(css: string): string {
  let out = "";
  let i = 0;
  while (i < css.length) {
    if (css.startsWith("var(", i)) {
      let depth = 0;
      for (; i < css.length; i += 1) {
        if (css[i] === "(") depth += 1;
        else if (css[i] === ")" && --depth === 0) break;
      }
      out += "var()";
      i += 1;
    } else {
      out += css[i];
      i += 1;
    }
  }
  return out;
}

/**
 * Colours that must not follow a theme, each with its reason (the declaration as it reads with `var(...)` removed).
 * Keep it short: a new entry needs a reason a reviewer agrees with.
 */
const ALLOWED: Record<string, string> = {
  // A QR code scans only as dark modules on a light quiet zone, in a dark theme too.
  "background: #fff": "shell/shell.css .ui-totp__qr",
  // The check mark sits on the swatch's own colour (any colour the person picks): white with a black edge reads on all.
  "fill: #fff": "forms/colorField.css .ui-color__swatch svg",
  "filter: drop-shadow(0 0 1px #000)": "forms/colorField.css .ui-color__swatch svg",
};

/** Raw colours of one stylesheet's text that no `--…` variable can override, one declaration each. */
function rawColours(css: string): string[] {
  return withoutVars(css)
    .split(/[;{}]/u)
    .map((part) => part.trim())
    .filter((part) => !part.startsWith("--")) // a custom property definition is the token itself
    .map((part) => part.replace(/rgba?\(var\(\)(?:,\s*(?:var\(\)|[\d.]+%?))?\)/gu, "")) // Vuetify's theme channels
    .filter((part) => RAW.test(part) && !(part.replace(/\s+/gu, " ") in ALLOWED));
}

describe("component CSS colours", () => {
  it("every raw colour is a variable's fallback", () => {
    const root = resolve(process.cwd(), "src");
    // The framework-free language picker is for plain HTML pages and has its own `--ui-lang-*` variables.
    const files = styleFiles(root).filter((file) => !file.includes(`${join("src", "static")}`));
    const hits = files.flatMap((file) => rawColours(cssOf(file)).map((line) => `${relative(root, file)}: ${line}`));
    expect(hits).toEqual([]);
  });

  it("the check catches a raw colour and accepts fallbacks and theme channels", () => {
    expect(rawColours(".a { box-shadow: 0 2px 8px rgb(0 0 0 / 20%); }")).toHaveLength(1);
    expect(rawColours(".b { color: #b3261e; }")).toHaveLength(1);
    expect(rawColours(".c { color: var(--ui-error, #b3261e); }")).toEqual([]);
    expect(rawColours(".d { box-shadow: var(--ui-popover-shadow, 0 2px 8px rgb(0 0 0 / 20%)); }")).toEqual([]);
    expect(rawColours(".e { color: rgb(var(--v-theme-primary, 25 118 210)); }")).toEqual([]);
    expect(rawColours(".f { color: CanvasText; background: SelectedItem; }")).toEqual([]);
  });
});
