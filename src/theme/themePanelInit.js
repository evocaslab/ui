/* The first-paint script of UiThemePanel as a file, for a page whose content security policy forbids inline scripts (a
 * browser extension page, or `script-src 'self'`): `<script src="theme-panel-init.js" data-key="my.key"></script>` in
 * `<head>`. It paints the remembered choice before the first paint (the same work as `themePanelInitScript`), then
 * keeps `data-theme` and the colour variables right while the page lives: it follows the system scheme in `system` mode
 * and another window's change. `data-key` is the panel's `storageName` (default `ui.theme-panel.v1`).
 * Plain ES2019 with `var` and no import, so it runs as a classic script. Keep it that way. */
(function () {
  var script = document.currentScript;
  var key = (script && script.getAttribute("data-key")) || "ui.theme-panel.v1";
  var cacheKey = key + ".paint";
  function paint() {
    try {
      var s = localStorage.getItem(cacheKey);
      if (!s) return;
      var p = JSON.parse(s);
      var d = false;
      try {
        d = matchMedia("(prefers-color-scheme: dark)").matches;
      } catch (e) {
        d = false;
      }
      var c = p.m === "dark" || (p.m !== "light" && d) ? p.d : p.l;
      if (!c || !c.v) return;
      var r = document.documentElement;
      r.setAttribute("data-theme", c.t);
      r.style.colorScheme = c.t;
      for (var k in c.v) r.style.setProperty(k, c.v[k]);
    } catch (e) {
      /* Nothing remembered or storage blocked: the page keeps its own look. */
    }
  }
  paint();
  try {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint);
  } catch (e) {
    /* No matchMedia: `system` stays light. */
  }
  addEventListener("storage", function (event) {
    if (event.key === null || event.key === cacheKey) paint();
  });
})();
