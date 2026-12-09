// One spec, two implementations (docs/static-layer.md, B-261205-ui-static-layer-rest): the Vue side's theme logic
// (`readThemePreference` + `applyTheme`) and the framework-free `src/static/ui.js` must give the same `data-theme`,
// `color-scheme` and stored value for every stored value and OS setting. Both now come from
// `src/theme/themeCore.js` (inlined into ui.js by `just release-static-build`); this table guards the wiring.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyTheme, DEFAULT_THEME_KEY, readThemePreference } from "../src/theme/theme";

const source = readFileSync(resolve(process.cwd(), "src/static/ui.js"), "utf8");
const markup = `<ui-theme-switch><fieldset><legend>Theme</legend>
  <label><input type="radio" name="t" value="light" />Light</label>
  <label><input type="radio" name="t" value="dark" />Dark</label>
  <label><input type="radio" name="t" value="system" checked />System</label></fieldset></ui-theme-switch>`;

interface Outcome {
  theme: string | null;
  colorScheme: string;
}

const STORED = [null, "light", "dark", "system", "garbage"] as const;
let loaded = false;

function reset(stored: string | null, osDark: boolean): void {
  localStorage.clear();
  if (stored !== null) localStorage.setItem(DEFAULT_THEME_KEY, stored);
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
  vi.stubGlobal("matchMedia", () => ({ matches: osDark, addEventListener: () => undefined }));
}

function outcome(): Outcome {
  return { theme: document.documentElement.getAttribute("data-theme"), colorScheme: document.documentElement.style.colorScheme };
}

function vueSide(stored: string | null, osDark: boolean): Outcome {
  reset(stored, osDark);
  applyTheme(readThemePreference() ?? "system", document.documentElement, osDark);
  return outcome();
}

function staticSide(stored: string | null, osDark: boolean): Outcome {
  reset(stored, osDark);
  document.body.innerHTML = markup;
  if (!loaded) {
    (0, eval)(source);
    loaded = true;
  }
  return outcome();
}

beforeEach(() => {
  document.body.innerHTML = "";
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme logic parity: Vue and static", () => {
  for (const stored of STORED) {
    for (const osDark of [false, true]) {
      it(`stored ${String(stored)} with the OS ${osDark ? "dark" : "light"} gives the same page theme`, () => {
        const expected = vueSide(stored, osDark);
        expect(staticSide(stored, osDark)).toEqual(expected);
      });
    }
  }
});
