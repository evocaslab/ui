/* CSP-safe synchronous first-paint theme initializer (no inline script required; works under `script-src 'self'`,
 * including Manifest V3 extensions). Load via `<script src="..."></script>` in `<head>`.
 * Optional attributes on the `<script>` tag:
 *   data-theme-key       panel storage key (default: "ui.theme-panel.v2")
 *   data-theme-mode-key  simple theme preference key (default: "ui.theme.v1") */
(function () {
  try {
    var script = typeof document !== "undefined" ? document.currentScript : null;
    var panelKey = (script && script.getAttribute("data-theme-key")) || "ui.theme-panel.v2";
    var modeKey = (script && script.getAttribute("data-theme-mode-key")) || "ui.theme.v1";
    var root = document.documentElement;
    var dark = false;
    var strong = false;
    try {
      dark = matchMedia("(prefers-color-scheme: dark)").matches;
    } catch (e) {}
    try {
      strong = matchMedia("(prefers-contrast: more)").matches;
    } catch (e) {}

    var rawPaint = null;
    try {
      rawPaint = localStorage.getItem(panelKey + ".paint");
    } catch (e) {}

    if (rawPaint) {
      var paint = JSON.parse(rawPaint);
      var useDark = paint.m === "dark" || (paint.m !== "light" && dark);
      var useStrong = paint.c === "strong" || (paint.c !== "default" && strong);
      var entry = (useStrong ? (useDark ? paint.ds : paint.ls) : null) || (useDark ? paint.d : paint.l);
      if (entry && entry.v) {
        root.setAttribute("data-theme", entry.t);
        if (entry.c) root.setAttribute("data-contrast", entry.c);
        root.style.colorScheme = entry.t;
        for (var name in entry.v) {
          if (Object.prototype.hasOwnProperty.call(entry.v, name)) root.style.setProperty(name, entry.v[name]);
        }
        return;
      }
    }

    var pref = null;
    try {
      pref = localStorage.getItem(modeKey);
    } catch (e) {}
    if (pref === "light" || pref === "dark" || pref === "system") {
      var resolved = pref === "system" ? (dark ? "dark" : "light") : pref;
      root.setAttribute("data-theme", resolved);
      root.setAttribute("data-contrast", strong ? "strong" : "default");
      root.style.colorScheme = resolved;
    }
  } catch (e) {}
})();
