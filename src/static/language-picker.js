/* Framework-free language picker: docs/static-language-picker.md. */
(function (d) {
  var root = d.documentElement;
  if (root.hasAttribute("data-ui-lang-ready")) return;
  root.setAttribute("data-ui-lang-ready", "");
  var KEY = "ui-lang";
  var pickers = [].slice.call(d.querySelectorAll("[data-ui-lang]"));
  var code = function (el) {
    return el.getAttribute("data-lang") || el.getAttribute("lang") || el.value || "";
  };
  var items = function (p) {
    return [].slice.call(p.querySelectorAll("option,a,button"));
  };
  var find = function (c) {
    for (var i = 0; i < pickers.length; i++)
      for (var list = items(pickers[i]), j = 0; j < list.length; j++) if (code(list[j]) === c) return list[j];
  };
  var isLink = (el) => el.tagName === "A" && (el.getAttribute("href") || "#")[0] !== "#";
  function show(c) {
    pickers.forEach(function (p) {
      if (p.tagName === "SELECT") p.value = c;
      items(p).forEach(function (el) {
        if (code(el) === c) el.setAttribute("aria-current", "true");
        else el.removeAttribute("aria-current");
      });
    });
  }
  function pick(c, save) {
    var el = find(c);
    if (!el) return;
    root.lang = c;
    root.dir = el.getAttribute("dir") === "rtl" ? "rtl" : "ltr";
    show(c);
    if (save)
      try {
        localStorage.setItem(KEY, c);
      } catch (e) {
        /* private mode: the choice lasts for this page only */
      }
    d.dispatchEvent(new CustomEvent("ui-language", { detail: { lang: c } }));
  }
  var saved;
  try {
    saved = localStorage.getItem(KEY);
  } catch (e) {
    saved = null;
  }
  var was = saved && find(saved);
  if (was && !isLink(was)) pick(saved, false);
  else show(root.lang);
  pickers.forEach(function (p) {
    p.addEventListener(p.tagName === "SELECT" ? "change" : "click", function (e) {
      var t = p.tagName === "SELECT" ? p.selectedOptions[0] : e.target.closest("a,button");
      if (!t || !p.contains(t)) return;
      if (!isLink(t)) e.preventDefault();
      pick(code(t), true);
    });
  });
})(document);
