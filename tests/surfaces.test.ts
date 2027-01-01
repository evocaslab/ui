// A panel that floats over the page, or a cell that sticks over rows, takes the theme's surface (`--ui-surface`) and ink.
// Painted in the browser's own `Canvas` it was a white (or black) box on a themed app, and each app overrode it.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(process.cwd(), "src");
const SURFACE = "background: var(--ui-surface, Canvas)";
const INK = "color: var(--ui-ink, var(--ui-on-surface, CanvasText))";

/** Rules that may paint the bare system surface, each with its reason. */
const ALLOWED: Record<string, string> = {
  "base.css :where(html, body)": "printed paper is white whatever the theme",
  "forms/calendar.css .ui-calendar__day": "inside the forced-colours rule, where only system colours count",
  "map/map.css .ui-map__credit": "the credit lies on the map's own picture, not on a page surface",
  "shell/appShell.css .ui-shell__skip": "the skip link stands on any bar, in the system pair",
  "nav/nav.css .ui-nav-footer__chooser": "the menu switcher's chooser has its own change",
};

/** `selector -> declarations` of a stylesheet; a rule inside `@media` counts as its own. */
function rules(css: string): { selector: string; body: string }[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//gu, "").matchAll(/([^{};]+)\{([^{}]*)\}/gu)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/gu, " "),
    body: (m[2] ?? "").replace(/\s+/gu, " "),
  }));
}

/** The selectors that set a background from a `Canvas` no variable can replace. */
function bareSurfaces(css: string): string[] {
  return rules(css)
    .filter(({ body }) => /background(?:-color)?: ?(?:color-mix\(in srgb, )?Canvas\b/u.test(body))
    .map(({ selector }) => selector);
}

/** Every stylesheet of the Vue components (`static/` is the no-build twin, with its own sheet). */
function sheets(dir = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "static" ? [] : sheets(path);
    return entry.name.endsWith(".css") ? [relative(SRC, path)] : [];
  });
}

const read = (file: string): string => readFileSync(join(SRC, file), "utf8");

describe("surfaces follow the theme", () => {
  it("paints no panel in the browser's own surface colour outside the allowed rules", () => {
    const found = sheets().flatMap((file) => bareSurfaces(read(file)).map((selector) => `${file} ${selector}`));
    expect(new Set(found)).toEqual(new Set(Object.keys(ALLOWED)));
  });

  it("finds a bare surface and accepts a themed one", () => {
    expect(bareSurfaces(".a { background: Canvas; } .b { background: color-mix(in srgb, Canvas 75%, transparent); }")).toEqual([".a", ".b"]);
    expect(bareSurfaces(`.a { ${SURFACE}; } .b { background: CanvasText; }`)).toEqual([]);
  });

  it.each([
    ["hotkeyHelp.css", ".ui-hotkey-help"],
    ["lists/lists.css", ".ui-columns.ui-list__pop > div"],
    ["lists/lists.css", ".ui-filters__panel"],
    ["lists/lists.css", ".ui-toolbar__menubody"],
    ["lists/lists.css", ".ui-list__help"],
    ["nav/nav.css", ".ui-nav-drawer__panel"],
    ["shell/shell.css", ".ui-toast"],
    ["shell/shell.css", ".ui-toast-history__panel"],
    ["shell/shell.css", ".ui-usermenu__panel"],
  ])("%s %s sets the surface and the ink together", (file, selector) => {
    const body = rules(read(file))
      .filter((rule) => rule.selector === selector)
      .map((rule) => rule.body)
      .join(" ");
    expect(body).toContain(SURFACE);
    expect(body).toContain(INK);
  });
});
