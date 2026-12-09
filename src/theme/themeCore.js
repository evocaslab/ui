/* The theme rules both sides share: the Vue side (`theme.ts`) imports this file and `ui.js` carries a copy of it
 * between its `themeCore` markers (`just release-static-build`; `tests/staticBuild.test.ts` fails when stale).
 * Plain ES2019 with `var` and no import, so the copy runs in a classic script. Keep it that way. */
export var THEME_KEY = "ui.theme.v1";

/** `light`, `dark` or `system`; anything else is `undefined`. */
export function parsePreference(raw) {
  return raw === "light" || raw === "dark" || raw === "system" ? raw : undefined;
}

/** `system` follows the OS; the other two are themselves. */
export function resolveTheme(preference, prefersDark) {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

/** The remembered preference, or `undefined` when nothing valid is stored or storage is blocked. */
export function readPreference(storage, key) {
  try {
    return parsePreference(storage.getItem(key));
  } catch (e) {
    return undefined;
  }
}

/** Sets `data-theme` (light|dark) and `color-scheme` on `root`; returns what was applied. */
export function applyThemeTo(root, preference, prefersDark) {
  var resolved = resolveTheme(preference, prefersDark);
  root.setAttribute("data-theme", resolved);
  root.style.colorScheme = resolved;
  return resolved;
}
