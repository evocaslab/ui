/* The first-paint script of UiThemePanel as a file, for a page whose content security policy forbids inline scripts (a
 * browser extension page, or `script-src 'self'`): `<script src="theme-init.js" data-key="my.key"></script>` in
 * `<head>`. It paints the remembered choice before the first paint (the same work as `themePanelInitScript`), then
 * keeps `data-theme`, `data-contrast` and the colour variables right while the page lives: it follows the system scheme
 * and contrast and another window's change. With no panel choice it applies the light / dark / system preference of
 * the theme switch.
 * Optional attributes on the `<script>` tag:
 *   data-key, data-theme-key   panel storage key (default "ui.theme-panel.v2")
 *   data-theme-mode-key        theme switch preference key (default "ui.theme.v1")
 * Plain ES2019 with `var`, so it runs as a classic script. Keep it that way. */
(function () {
  var script = document.currentScript;
  var attribute = function (name) {
    return script && script.getAttribute(name);
  };
  var key = attribute("data-key") || attribute("data-theme-key") || "ui.theme-panel.v2";
  var modeKey = attribute("data-theme-mode-key") || "ui.theme.v1";
  var cacheKey = key + ".paint";
  // A choice made before v2 paints on the first load too.
  var oldCacheKey = key === "ui.theme-panel.v2" ? "ui.theme-panel.v1.paint" : null;

  function matches(query) {
    try {
      return matchMedia(query).matches;
    } catch (e) {
      return false;
    }
  }
  function paint() {
    try {
      var root = document.documentElement;
      var dark = matches("(prefers-color-scheme: dark)");
      var strong = matches("(prefers-contrast: more)");
      var raw = localStorage.getItem(cacheKey) || (oldCacheKey && localStorage.getItem(oldCacheKey));
      if (raw) {
        var cache = JSON.parse(raw);
        var useDark = cache.m === "dark" || (cache.m !== "light" && dark);
        var useStrong = cache.c === "strong" || (cache.c !== "default" && strong);
        var entry = (useStrong ? (useDark ? cache.ds : cache.ls) : null) || (useDark ? cache.d : cache.l);
        if (entry && entry.v) {
          root.setAttribute("data-theme", entry.t);
          if (entry.c) root.setAttribute("data-contrast", entry.c);
          root.style.colorScheme = entry.t;
          for (var name in entry.v) root.style.setProperty(name, entry.v[name]);
          return;
        }
      }
      var pref = localStorage.getItem(modeKey);
      if (pref === "light" || pref === "dark" || pref === "system") {
        var resolved = pref === "system" ? (dark ? "dark" : "light") : pref;
        root.setAttribute("data-theme", resolved);
        root.setAttribute("data-contrast", strong ? "strong" : "default");
        root.style.colorScheme = resolved;
      }
    } catch (e) {
      /* Nothing remembered or storage blocked: the page keeps its own look. */
    }
  }
  paint();
  ["(prefers-color-scheme: dark)", "(prefers-contrast: more)"].forEach(function (query) {
    try {
      matchMedia(query).addEventListener("change", paint);
    } catch (e) {
      /* No matchMedia: `system` stays light. */
    }
  });
  addEventListener("storage", function (event) {
    if (event.key === null || event.key === cacheKey) paint();
  });
})();
