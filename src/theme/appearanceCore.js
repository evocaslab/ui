/* The appearance rules both sides share, beside `themeCore.js`: the Vue side (`themePanelState.ts`) imports this file,
 * `appearance.js` and `theme-init.js` carry a copy of both modules between their markers
 * (`just release-static-build`; `tests/staticBuild.test.ts` fails when stale). Plain ES2019 with `var`, so the copy runs
 * in a classic script. Keep it that way; the one import line is dropped from the copy. */
import { applyThemeTo, parsePreference, readPreference, resolveTheme } from "./themeCore.js";

export var PANEL_KEY = "ui.theme-panel.v2";
export var APPEARANCE_KEY = "ui.appearance.v1";

/** `default`, `strong` or `system`; anything else is `undefined`. */
export function parseContrast(raw) {
  return raw === "default" || raw === "strong" || raw === "system" ? raw : undefined;
}

export function resolveContrast(contrast, prefersMore) {
  if (contrast === "system") return prefersMore ? "strong" : "default";
  return contrast;
}

/** The stored object under `key + suffix` and where it sits; the panel's v1 key counts while v2 is absent. */
export function readStored(storage, key, suffix) {
  var keys = [key + suffix];
  if (key === PANEL_KEY) keys.push("ui.theme-panel.v1" + suffix);
  try {
    for (var i = 0; i < keys.length; i++) {
      var raw = storage.getItem(keys[i]);
      if (raw) {
        var value = JSON.parse(raw);
        return value && typeof value === "object" ? { key: keys[i], value: value } : undefined;
      }
    }
  } catch (e) {
    /* Blocked or broken: as if nothing is stored. */
  }
  return undefined;
}

/** The stored appearance object made safe and, with a `root`, painted on it: font, font size, reduced motion, the
 * context menu choice and the screen reader hint. A default removes its attribute, so the page's own look stays.
 * Self-contained on purpose: `appearanceInitScript` puts this function's own source in an inline script. */
export function paintAppearance(root, stored) {
  var fonts = {
    system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    sans: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: 'ui-monospace, "Cascadia Code", Menlo, Consolas, monospace',
  };
  var extra = stored && typeof stored === "object" ? stored : {};
  var size = extra.fontSize;
  var state = {
    font: Object.prototype.hasOwnProperty.call(fonts, extra.font) ? extra.font : "default",
    fontSize: typeof size === "number" && size >= 0.8 && size <= 2 ? size : 1,
    motion: extra.motion === "reduce" ? "reduce" : "system",
    customContextMenus: extra.customContextMenus !== false,
    screenReaderMode: extra.screenReaderMode === true,
  };
  if (!root) return state;
  var flag = function (name, value) {
    if (value === null) root.removeAttribute(name);
    else root.setAttribute(name, value);
  };
  var names = ["--ui-font-user", "--ui-font-body", "--ui-font-display"];
  if (state.font !== "default") {
    for (var i = 0; i < names.length; i++) root.style.setProperty(names[i], fonts[state.font]);
  } else if (root.hasAttribute("data-font")) {
    for (var j = 0; j < names.length; j++) root.style.removeProperty(names[j]);
  }
  flag("data-font", state.font === "default" ? null : state.font);
  if (state.fontSize === 1) root.style.removeProperty("--ui-font-scale");
  else root.style.setProperty("--ui-font-scale", String(state.fontSize));
  flag("data-font-size", state.fontSize === 1 ? null : "");
  flag("data-motion", state.motion === "reduce" ? "reduce" : null);
  flag("data-context-menus", state.customContextMenus ? null : "native");
  flag("data-sr-mode", state.screenReaderMode ? "" : null);
  return state;
}

/** Paints what is stored on `root` and returns it with the colour variables set. `options`: `key` (panel), `modeKey`,
 * `dark` and `strong` (what the OS asks for), `all` (also paint the defaults when nothing is chosen). */
export function paintStored(root, storage, options) {
  var cache = readStored(storage, options.key, ".paint");
  var paint = cache && cache.value;
  var panel = readStored(storage, options.key, "");
  var value = panel ? panel.value : {};
  var look = readStored(storage, APPEARANCE_KEY, "");
  var extra = look ? look.value : {};
  var mode = (paint && parsePreference(paint.m)) || readPreference(storage, options.modeKey) || parsePreference(value.mode);
  var contrast = (paint && parseContrast(paint.c)) || parseContrast(value.contrast);
  var own = paintAppearance(null, extra);
  var state = {
    mode: mode || "system",
    contrast: contrast || "system",
    fontSize: own.fontSize,
    motion: own.motion,
    vars: [],
  };
  var scheme = resolveTheme(state.mode, options.dark);
  var dark = scheme === "dark";
  var strong = resolveContrast(state.contrast, options.strong) === "strong";
  var entry = paint && ((strong ? (dark ? paint.ds : paint.ls) : null) || (dark ? paint.d : paint.l));
  // A cache written by an older release may hold one scheme only: never paint it over the other one.
  if (entry && entry.v && entry.t === scheme) {
    root.setAttribute("data-theme", entry.t);
    if (entry.c) root.setAttribute("data-contrast", entry.c);
    root.style.colorScheme = entry.t;
    for (var name in entry.v) {
      root.style.setProperty(name, entry.v[name]);
      state.vars.push(name);
    }
  } else if (options.all || mode || contrast) {
    if (options.all || mode) applyThemeTo(root, state.mode, options.dark);
    root.setAttribute("data-contrast", resolveContrast(state.contrast, options.strong));
  }
  paintAppearance(root, extra);
  return state;
}
