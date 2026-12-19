/* Display preferences (docs/static-layer.md). In <head>, not deferred. */
(function (w, d) {
  var KEY = "ui.display.v1";
  var root = d.documentElement;
  /* The first word of each is the default. */
  var CHOICES = { hourCycle: "h23 h12", density: "normal compact comfortable", motion: "system reduce full" };
  var prefs = {};
  var saved;
  var valid = function (k, v) {
    return CHOICES[k] && CHOICES[k].split(" ").indexOf(v) >= 0;
  };
  try {
    saved = JSON.parse(w.localStorage.getItem(KEY));
  } catch (e) {
    /* blocked or bad JSON */
  }
  for (var key in CHOICES) prefs[key] = saved && valid(key, saved[key]) ? saved[key] : CHOICES[key].split(" ")[0];
  function apply() {
    root.setAttribute("data-density", prefs.density);
    root.setAttribute("data-motion", prefs.motion);
  }

  /* Date, time or both. Only a `Z` or offset makes an instant; the rest shows as written. */
  var ISO = /^(?:(\d{4})-(\d\d)-(\d\d))?(?:(?:^|[T ])(\d\d):(\d\d)(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?$/;
  function format(el) {
    var m = ISO.exec(el.getAttribute("datetime"));
    if (!m || !(m[1] || m[4]) || m[4] > 23 || m[5] > 59) return;
    var month = m[2] || 1;
    var t = Date.UTC(m[1] || 2000, month - 1, m[3] || 1, m[4] || 0, m[5] || 0);
    if (new Date(t).getUTCMonth() !== month - 1) return; /* 30 February */
    var options = { timeZone: "UTC" };
    var offset = m[1] && m[6];
    if (offset) {
      var o = offset.replace(":", "");
      if (o !== "Z") t -= (o[0] + 1) * (o.slice(1, 3) * 60 + +o.slice(3)) * 60000;
      var zone = root.getAttribute("data-time-zone") || "Europe/Kyiv";
      options.timeZone = zone === "auto" ? undefined : zone;
    }
    if (m[1]) {
      options.day = options.year = "numeric";
      options.month = "short";
    }
    if (m[4]) {
      options.hour = prefs.hourCycle === "h23" ? "2-digit" : "numeric";
      options.minute = "2-digit";
      options.hourCycle = prefs.hourCycle;
    }
    var lang = root.lang || "en";
    if (/^en\b/i.test(lang)) lang = "en-GB"; /* day-month-year */
    try {
      el.textContent = new Intl.DateTimeFormat(lang, options).format(t);
    } catch (e) {
      /* unknown zone or language: server text stays */
    }
  }
  function render() {
    d.querySelectorAll("time[datetime]").forEach(format);
  }
  function start() {
    d.querySelectorAll("ui-display [data-pref] input").forEach(function (r) {
      r.checked = prefs[r.closest("[data-pref]").getAttribute("data-pref")] === r.value;
    });
    render();
  }

  apply();
  d.addEventListener("change", function (e) {
    var box = e.target.closest("ui-display [data-pref]");
    var k = box && box.getAttribute("data-pref");
    if (!valid(k, e.target.value)) return;
    prefs[k] = e.target.value;
    try {
      w.localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch (x) {
      /* this page only */
    }
    apply();
    render();
  });
  d.addEventListener("ui-language", render);
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", start);
  else start();
})(window, document);
