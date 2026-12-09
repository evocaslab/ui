// Forced colours (Windows contrast themes, `forced-colors: active`) replace every background with Canvas and drop
// box shadows. A selected, current, pressed or checked state drawn only as a tint or a shadow then vanishes, and the
// person cannot tell which tab, page or filter is on (WCAG 1.4.1, 1.4.11). Each such rule in the package needs a
// forced-colors rule for the same selector in the same stylesheet (usually `SelectedItem` / `SelectedItemText`).
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const STATE = /\[aria-current|\[aria-selected="true"\]|\[aria-pressed="true"\]|:checked|--selected\b/u;
const PAINT = /(?:^|;)\s*(?:background(?:-color)?|box-shadow)\s*:/u;
const FORCED = "@media (forced-colors: active)";

function styleFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return styleFiles(path);
    return /\.(?:css|vue)$/u.test(entry.name) ? [path] : [];
  });
}

/** The CSS of a file: a stylesheet as is, a component's `<style>` blocks joined; comments removed. */
function cssOf(file: string): string {
  const text = readFileSync(file, "utf8");
  const css = file.endsWith(".vue") ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)].map((m) => m[1] ?? "").join("\n") : text;
  return css.replace(/\/\*[\s\S]*?\*\//gu, "");
}

/** Split the CSS into the forced-colors blocks and the rest (brace matching, so nested rules stay whole). */
function splitForced(css: string): { forced: string; rest: string } {
  let forced = "";
  let rest = css;
  for (let start = rest.indexOf(FORCED); start !== -1; start = rest.indexOf(FORCED)) {
    let depth = 0;
    let end = rest.indexOf("{", start);
    for (; end < rest.length; end += 1) {
      if (rest[end] === "{") depth += 1;
      else if (rest[end] === "}" && --depth === 0) break;
    }
    forced += rest.slice(start, end + 1);
    rest = rest.slice(0, start) + rest.slice(end + 1);
  }
  return { forced, rest };
}

/** Selectors of rules that draw a state only as a background or a shadow, with no forced-colors rule of their own. */
function uncovered(css: string): string[] {
  const { forced, rest } = splitForced(css);
  const missing: string[] = [];
  for (const match of rest.matchAll(/([^{}]+)\{([^{}]*)\}/gu)) {
    const body = match[2] ?? "";
    for (const raw of (match[1] ?? "").split(",")) {
      const selector = raw.trim();
      if (STATE.test(selector) && PAINT.test(body) && !forced.includes(selector)) missing.push(selector);
    }
  }
  return missing;
}

describe("selected states in forced colours", () => {
  it("every state drawn as a tint or shadow has a forced-colors rule", () => {
    const root = resolve(process.cwd(), "src");
    const hits = styleFiles(root).flatMap((file) => uncovered(cssOf(file)).map((selector) => `${relative(root, file)}: ${selector}`));
    expect(hits).toEqual([]);
  });

  it("the check catches a tint-only state and accepts a covered one", () => {
    const tint = '.a[aria-pressed="true"] { background: color-mix(in srgb, currentColor 15%, transparent); }';
    expect(uncovered(tint)).toEqual(['.a[aria-pressed="true"]']);
    expect(uncovered('.b[aria-current="page"] { box-shadow: inset 0 3px 0 red; }')).toEqual(['.b[aria-current="page"]']);
    const covered = `${tint}\n${FORCED} {\n  .a[aria-pressed="true"] { background: SelectedItem; }\n}`;
    expect(uncovered(covered)).toEqual([]);
    expect(uncovered('.c[aria-pressed="true"] { font-weight: 600; }')).toEqual([]);
  });
});
