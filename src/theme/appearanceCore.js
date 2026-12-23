/* The appearance rules both sides share, beside `themeCore.js`: the Vue side (`themePanelState.ts`) imports this file,
 * `appearance.js` and `theme-init.js` carry a copy of both modules between their markers
 * (`just release-static-build`; `tests/staticBuild.test.ts` fails when stale). Plain ES2019 with `var`, so the copy runs
 * in a classic script. Keep it that way; the one import line is dropped from the copy. */
import { applyThemeTo, parsePreference, readPreference, resolveTheme } from "./themeCore";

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
  var size = typeof extra.fontSize === "number" && extra.fontSize >= 0.8 && extra.fontSize <= 2 ? extra.fontSize : 1;
  var state = {
    mode: mode || "system",
    contrast: contrast || "system",
    fontSize: size,
    motion: extra.motion === "reduce" ? "reduce" : "system",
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
  if (size === 1) {
    root.removeAttribute("data-font-size");
    root.style.removeProperty("--ui-font-scale");
  } else {
    root.setAttribute("data-font-size", "");
    root.style.setProperty("--ui-font-scale", String(size));
  }
  if (state.motion === "reduce") root.setAttribute("data-motion", "reduce");
  else root.removeAttribute("data-motion");
  return state;
}
