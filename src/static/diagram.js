/* Framework-free `<ui-diagram>`: docs/diagram.md. Load with `defer`. ES2019, no dependencies, no network, no eval. */
(function (w) {
  if (!w.customElements) return;
  /* BEGIN diagramCore: generated from src/diagram/diagramCore.js by `just release-static-build`; do not edit here */
  var STRINGS = {
    en: {
      bar: "Diagram controls",
      back: "Previous step",
      next: "Next step",
      play: "Play steps",
      pause: "Pause",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      reset: "Reset zoom",
      fit: "Fit to screen",
      hint: "Hover or select a box to trace its path. Escape clears.",
      node: "{n}: {b} before it, {a} after it. Escape clears.",
      step: "Step {k} of {m}: {t}",
    },
    uk: {
      bar: "Керування діаграмою",
      back: "Попередній крок",
      next: "Наступний крок",
      play: "Показати кроки",
      pause: "Пауза",
      zoomIn: "Збільшити",
      zoomOut: "Зменшити",
      reset: "Скинути масштаб",
      fit: "Вмістити в екран",
      hint: "Наведіть або виберіть блок, щоб простежити шлях. Esc скидає.",
      node: "{n}: {b} до нього, {a} після нього. Esc скидає.",
      step: "Крок {k} з {m}: {t}",
    },
  };

  var NODES = "[data-id]:not([data-from]), [data-n], .atlas-node, g.node";
  var EDGES = "g[data-from][data-to], .atlas-edge, g.edge, g.trunk";
  var MAX_ZOOM = 6;
  var STEP_MS = 900;
  var diagramCount = 0;

  function toArray(list) {
    return Array.prototype.slice.call(list);
  }

  function nodeId(node) {
    return node.getAttribute("data-atlas-id") || node.getAttribute("data-id") || node.getAttribute("data-n");
  }

  function edgeFrom(edge) {
    return edge.getAttribute("data-from") || edge.getAttribute("data-source");
  }

  /** The boxes a line points to: one, or for an atlas C4 trunk (`g.trunk`) a space-separated list. */
  function edgeTargets(edge) {
    var to = edge.getAttribute("data-to");
    if (!to) return [];
    return edge.classList.contains("trunk") ? to.split(/\s+/).filter(Boolean) : [to];
  }

  /** The first direct child with this tag name. */
  function childByTag(el, tag) {
    var found = toArray(el.children).filter(function (c) {
      return c.tagName.toLowerCase() === tag;
    });
    return found[0] || null;
  }

  function textOfChild(el, tag) {
    var child = childByTag(el, tag);
    return child ? (child.textContent || "").trim() : "";
  }

  /** The JSON block with box details that sits next to the SVG; an unreadable one is ignored. */
  function readDetails(host) {
    var script = host.querySelector('script[type="application/json"]');
    if (!script) return {};
    try {
      var data = JSON.parse(script.textContent || "{}");
      return (data && data.boxes) || {};
    } catch (e) {
      return {};
    }
  }

  /**
   * Enhance the `svg[data-atlas]` inside `host`. Returns `null` when there is none, else `{ svg, select, destroy }`;
   * `destroy` puts the markup back.
   *
   * @param {HTMLElement} host
   * @param {{ lang?: string | undefined, text?: Record<string, string | undefined> | undefined }} [options] `text` wins over the language's words
   */
  function mountDiagram(host, options) {
    var svg = host.querySelector("svg[data-atlas]");
    if (!svg) return null;
    var doc = host.ownerDocument;
    var win = doc.defaultView;
    var opts = options || {};
    var langEl = host.closest("[lang]");
    var lang = opts.lang || (langEl && langEl.getAttribute("lang")) || "en";
    var say = Object.assign({}, /^uk/i.test(lang) ? STRINGS.uk : STRINGS.en, opts.text);
    var details = readDetails(host);
    var undo = [];
    var uid = "ui-dg-" + ++diagramCount;

    function on(target, type, handler, opts2) {
      target.addEventListener(type, handler, opts2);
      undo.push(function () {
        target.removeEventListener(type, handler, opts2);
      });
    }
    function setAttr(el, name, value) {
      var had = el.getAttribute(name);
      if (value === null) el.removeAttribute(name);
      else el.setAttribute(name, value);
      undo.push(function () {
        if (had === null) el.removeAttribute(name);
        else el.setAttribute(name, had);
      });
    }
    function addClass(el, name) {
      el.classList.add(name);
      undo.push(function () {
        el.classList.remove(name);
      });
    }
    function make(tag, cls, parent) {
      var el = doc.createElement(tag);
      el.className = cls;
      if (parent) parent.appendChild(el);
      return el;
    }

    var nodes = toArray(svg.querySelectorAll(NODES));
    var edges = toArray(svg.querySelectorAll(EDGES));
    var byId = {};
    var info = {};

    // A picture with controls inside is a group, not an image (an image's children are not exposed).
    setAttr(svg, "role", "group");
    // A box tooltip is drawn by the element, so the browser's own title tooltip goes; the name moves to aria-label.
    nodes.forEach(function (n) {
      var id = nodeId(n);
      var title = childByTag(n, "title");
      var name = n.getAttribute("aria-label") || textOfChild(n, "title") || id;
      var text = (details[id] && details[id].text) || textOfChild(n, "desc");
      byId[id] = n;
      info[id] = { name: name.trim(), text: text };
      if (title) {
        var after = title.nextSibling;
        n.removeChild(title);
        undo.push(function () {
          n.insertBefore(title, after);
        });
      }
      addClass(n, "ui-dg-node");
      // A label wrapped onto several lines is several elements: without a space between them the visible words run
      // together and no longer match the name.
      toArray(n.querySelectorAll("text + text, tspan + tspan")).forEach(function (line) {
        var space = document.createTextNode(" ");
        line.parentNode.insertBefore(space, line);
        undo.push(function () {
          space.parentNode.removeChild(space);
        });
      });
      setAttr(n, "aria-label", info[id].name);
      setAttr(n, "role", "button");
      setAttr(n, "tabindex", "0");
      setAttr(n, "aria-pressed", "false");
    });
    // Anything else the picture made focusable (a lane label) does nothing here, so it is not a control.
    toArray(svg.querySelectorAll('[role="button"], [tabindex]')).forEach(function (el) {
      if (nodes.indexOf(el) >= 0) return;
      setAttr(el, "role", null);
      setAttr(el, "tabindex", null);
    });
    edges.forEach(function (e) {
      addClass(e, "ui-dg-edge");
      var path = e.querySelector("path");
      if (!path) return;
      // A wide invisible copy of the line, so a thin line is easy to point at.
      var hit = path.cloneNode(false);
      ["class", "data-hops", "stroke-dasharray", "marker-end", "marker-start", "style"].forEach(function (a) {
        hit.removeAttribute(a);
      });
      hit.setAttribute("class", "ui-dg-hit");
      hit.setAttribute("fill", "none");
      hit.setAttribute("stroke", "transparent");
      hit.setAttribute("stroke-width", "14");
      path.parentNode.insertBefore(hit, path);
      undo.push(function () {
        hit.remove();
      });
    });

    // The view: a box that clips the zoomed picture.
    var view = make("div", "ui-dg-view", null);
    svg.parentNode.insertBefore(view, svg);
    view.appendChild(svg);
    undo.push(function () {
      // The app may have replaced the markup around the picture: then there is nowhere to put the old one back.
      if (view.parentNode) view.parentNode.insertBefore(svg, view);
      view.remove();
    });
    addClass(host, "ui-dg");
    addClass(svg, "ui-dg-svg");
    var bar = make("div", "ui-dg-bar", null);
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", say.bar);
    view.parentNode.insertBefore(bar, view);
    var status = make("p", "ui-dg-status", null);
    status.setAttribute("role", "status");
    status.textContent = say.hint;
    view.parentNode.insertBefore(status, view.nextSibling);
    var tip = make("div", "ui-dg-tip", host);
    tip.setAttribute("role", "tooltip");
    tip.id = uid + "-tip";
    tip.hidden = true;
    undo.push(function () {
      bar.remove();
      status.remove();
      tip.remove();
    });

    var reduce = !!(win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var pin = null;
    var hover = null;
    var level = -1;
    var timer = 0;
    var zoom = 1;
    var panX = 0;
    var panY = 0;
    var fit = false;

    function button(name, label, handler) {
      var b = make("button", "ui-dg-btn", bar);
      b.type = "button";
      b.textContent = label;
      b.setAttribute("data-dg", name);
      on(b, "click", handler);
      return b;
    }

    // Steps: breadth-first from the start boxes (the marked ones; without a mark, those no line points to); a step
    // lights the boxes it reaches.
    var steps = (function () {
      var starts = nodes.filter(function (n) {
        return n.classList.contains("atlas-initial");
      });
      if (!starts.length) {
        starts = nodes.filter(function (n) {
          var i = nodeId(n);
          return !edges.some(function (e) {
            return edgeTargets(e).indexOf(i) >= 0;
          });
        });
      }
      if (!starts.length && nodes.length) starts = [nodes[0]];
      var seen = {};
      var out = [{ n: starts, e: [] }];
      starts.forEach(function (n) {
        seen[nodeId(n)] = 1;
      });
      var collect = function (k) {
        var next = [];
        var arrows = [];
        out[k].n.forEach(function (n) {
          edges.forEach(function (e) {
            if (edgeFrom(e) !== nodeId(n)) return;
            edgeTargets(e).forEach(function (t) {
              if (!byId[t]) return;
              if (!seen[t]) {
                seen[t] = 1;
                next.push(byId[t]);
              }
              if (next.indexOf(byId[t]) >= 0) arrows.push(e);
            });
          });
        });
        if (next.length) out.push({ n: next, e: arrows });
      };
      for (var k = 0; k < out.length; k++) collect(k);
      return out;
    })();
    var last = steps.length - 1;

    var backBtn = button("back", say.back, function () {
      stepBy(-1);
    });
    var nextBtn = button("next", say.next, function () {
      stepBy(1);
    });
    var playBtn = reduce ? null : button("play", say.play, togglePlay);
    if (nodes.length < 2) {
      backBtn.hidden = true;
      nextBtn.hidden = true;
      if (playBtn) playBtn.hidden = true;
    }
    button("zoom-out", say.zoomOut, function () {
      zoomBy(1 / 1.25);
    });
    button("zoom-in", say.zoomIn, function () {
      zoomBy(1.25);
    });
    var resetBtn = button("reset", say.reset, function () {
      resetZoom();
    });
    var fitBtn = button("fit", say.fit, toggleFit);
    fitBtn.setAttribute("aria-pressed", "false");
    fitBtn.setAttribute("aria-keyshortcuts", "f");
    resetBtn.setAttribute("aria-keyshortcuts", "0");

    var MARKS = ["ui-dg-on", "ui-dg-seen", "ui-dg-up", "ui-dg-down", "ui-dg-sel"];
    function clearMarks() {
      svg.classList.remove("ui-dg-dim");
      toArray(svg.querySelectorAll("." + MARKS.join(", ."))).forEach(function (el) {
        MARKS.forEach(function (m) {
          el.classList.remove(m);
        });
      });
    }
    function mark(el, cls) {
      el.classList.add(cls);
    }
    /** Boxes and lines reachable from `id` along the arrows (dir 1) or against them (dir -1). */
    function reach(id, dir) {
      var seen = {};
      var lines = [];
      var todo = [id];
      seen[id] = 1;
      var visit = function (i) {
        edges.forEach(function (e) {
          var from = dir > 0 ? [edgeFrom(e)] : edgeTargets(e);
          if (from.indexOf(i) < 0) return;
          if (lines.indexOf(e) < 0) lines.push(e);
          (dir > 0 ? edgeTargets(e) : [edgeFrom(e)]).forEach(function (b) {
            if (!seen[b]) {
              seen[b] = 1;
              todo.push(b);
            }
          });
        });
      };
      while (todo.length) visit(todo.shift());
      return { ids: Object.keys(seen), lines: lines };
    }
    function trace(found, cls) {
      found.ids.forEach(function (i) {
        if (byId[i]) mark(byId[i], cls);
      });
      found.lines.forEach(function (e) {
        mark(e, cls);
      });
    }

    function showStep() {
      clearMarks();
      svg.classList.add("ui-dg-dim");
      for (var j = 0; j <= level; j++) {
        var cls = j === level ? "ui-dg-on" : "ui-dg-seen";
        steps[j].n.forEach(function (n) {
          mark(n, cls);
        });
        steps[j].e.forEach(function (e) {
          mark(e, cls);
        });
      }
      var names = steps[level].n.map(function (n) {
        return info[nodeId(n)].name;
      });
      status.textContent = say.step
        .replace("{k}", String(level + 1))
        .replace("{m}", String(steps.length))
        .replace("{t}", names.join(", "));
    }

    function refresh() {
      nodes.forEach(function (n) {
        n.setAttribute("aria-pressed", n === pin ? "true" : "false");
      });
      if (level >= 0) {
        showStep();
        return;
      }
      clearMarks();
      var el = pin || hover;
      if (!el) {
        status.textContent = say.hint;
        return;
      }
      svg.classList.add("ui-dg-dim");
      var id = nodeId(el);
      var down = reach(id, 1);
      var up = reach(id, -1);
      trace(up, "ui-dg-up");
      trace(down, "ui-dg-down");
      mark(el, "ui-dg-on");
      if (el === pin) mark(el, "ui-dg-sel");
      status.textContent = say.node
        .replace("{n}", info[id].name)
        .replace("{b}", String(up.ids.length - 1))
        .replace("{a}", String(down.ids.length - 1));
    }

    function select(el) {
      var next = el && el !== pin ? el : null;
      stop();
      level = -1;
      if (next === pin) {
        refresh();
        return;
      }
      pin = next;
      refresh();
      host.dispatchEvent(
        new win.CustomEvent("ui-diagram-select", { bubbles: true, detail: { id: pin ? nodeId(pin) : null } }),
      );
    }

    function stepTo(k) {
      if (pin) select(null);
      level = k < -1 ? last : k > last ? -1 : k;
      refresh();
    }
    function stepBy(d) {
      stop();
      stepTo(level + d);
    }
    function stop() {
      win.clearTimeout(timer);
      timer = 0;
      if (playBtn) playBtn.textContent = say.play;
    }
    function tick() {
      stepTo(level + 1);
      if (level >= last) {
        stop();
        return;
      }
      timer = win.setTimeout(tick, STEP_MS);
    }
    function togglePlay() {
      if (timer) {
        stop();
        return;
      }
      if (level >= last) level = -1;
      playBtn.textContent = say.pause;
      tick();
    }
    undo.push(function () {
      win.clearTimeout(timer);
    });

    // Zoom and pan are a CSS transform on the picture, clamped so the view stays filled; print drops it.
    function applyZoom() {
      var w = view.clientWidth;
      var h = view.clientHeight;
      panX = Math.min(0, Math.max(w - w * zoom, panX));
      panY = Math.min(0, Math.max(h - h * zoom, panY));
      svg.style.transform = zoom > 1 ? "translate(" + panX + "px, " + panY + "px) scale(" + zoom + ")" : "";
      view.classList.toggle("ui-dg-zoomed", zoom > 1);
      resetBtn.setAttribute("aria-disabled", zoom > 1 ? "false" : "true");
      host.setAttribute("data-zoom", String(Math.round(zoom * 100)));
    }
    /** Zoom by `factor` keeping the point (x, y) of the view where it is; without one, the middle. */
    function zoomBy(factor, x, y) {
      var next = Math.min(MAX_ZOOM, Math.max(1, zoom * factor));
      var cx = x === undefined ? view.clientWidth / 2 : x;
      var cy = y === undefined ? view.clientHeight / 2 : y;
      panX = cx - ((cx - panX) * next) / zoom;
      panY = cy - ((cy - panY) * next) / zoom;
      zoom = next;
      hideTip();
      applyZoom();
    }
    function resetZoom() {
      zoom = 1;
      panX = 0;
      panY = 0;
      applyZoom();
    }
    function panBy(dx, dy) {
      panX += dx;
      panY += dy;
      hideTip();
      applyZoom();
    }
    function toggleFit() {
      fit = !fit;
      host.classList.toggle("ui-dg-fit", fit);
      fitBtn.setAttribute("aria-pressed", fit ? "true" : "false");
      resetZoom();
    }
    undo.push(function () {
      svg.style.transform = "";
      host.classList.remove("ui-dg-fit");
      host.removeAttribute("data-zoom");
    });
    applyZoom();

    var tipFor = null;
    var tipTimer = 0;
    function hideTip() {
      win.clearTimeout(tipTimer);
      if (tipFor) tipFor.removeAttribute("aria-describedby");
      tipFor = null;
      tip.hidden = true;
    }
    function hideTipSoon() {
      win.clearTimeout(tipTimer);
      tipTimer = win.setTimeout(hideTip, 150);
    }
    function showTip(node) {
      win.clearTimeout(tipTimer);
      if (tipFor === node) return;
      hideTip();
      var data = info[nodeId(node)];
      if (!data.text) return;
      tip.textContent = "";
      make("strong", "ui-dg-tip-name", tip).textContent = data.name;
      make("span", "ui-dg-tip-text", tip).textContent = data.text;
      tip.hidden = false;
      var box = node.getBoundingClientRect();
      var frame = host.getBoundingClientRect();
      var left = Math.max(0, Math.min(box.left - frame.left, frame.width - tip.offsetWidth));
      tip.style.left = left + "px";
      tip.style.top = box.bottom - frame.top + 6 + "px";
      node.setAttribute("aria-describedby", tip.id);
      tipFor = node;
    }
    undo.push(hideTip);
    on(tip, "pointerenter", function () {
      win.clearTimeout(tipTimer);
    });
    on(tip, "pointerleave", hideTipSoon);

    function nodeAt(target) {
      var el = target && target.closest ? target.closest(".ui-dg-node") : null;
      return el && svg.contains(el) ? el : null;
    }
    on(svg, "pointerover", function (ev) {
      if (ev.pointerType === "touch") return;
      var el = nodeAt(ev.target);
      if (!el) return;
      hover = el;
      showTip(el);
      refresh();
    });
    on(svg, "pointerout", function (ev) {
      var el = nodeAt(ev.target);
      if (!el || el.contains(ev.relatedTarget)) return;
      hover = null;
      hideTipSoon();
      refresh();
    });
    on(svg, "focusin", function (ev) {
      var el = nodeAt(ev.target);
      if (!el) return;
      hover = el;
      showTip(el);
      refresh();
    });
    on(svg, "focusout", function (ev) {
      if (!nodeAt(ev.target)) return;
      hover = null;
      hideTip();
      refresh();
    });
    var dragged = false;
    on(svg, "click", function (ev) {
      if (!dragged) select(nodeAt(ev.target));
    });

    // Drag to pan and two-finger zoom; the pointer is captured only once it moves, so a click still reaches a box.
    var pointers = {};
    var start = null;
    function spread() {
      var p = Object.keys(pointers).map(function (k) {
        return pointers[k];
      });
      var r = view.getBoundingClientRect();
      return {
        d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
        x: (p[0].x + p[1].x) / 2 - r.left,
        y: (p[0].y + p[1].y) / 2 - r.top,
      };
    }
    on(view, "pointerdown", function (ev) {
      pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      dragged = false;
      start = { x: ev.clientX, y: ev.clientY, spread: Object.keys(pointers).length === 2 ? spread() : null };
    });
    on(view, "pointermove", function (ev) {
      var prev = pointers[ev.pointerId];
      if (!prev || !start) return;
      pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (start.spread && Object.keys(pointers).length === 2) {
        var now = spread();
        dragged = true;
        zoomBy(now.d / start.spread.d, now.x, now.y);
        start.spread = now;
        return;
      }
      if (zoom <= 1) return;
      if (!dragged && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 4) return;
      if (!dragged && view.setPointerCapture) view.setPointerCapture(ev.pointerId);
      dragged = true;
      panBy(ev.clientX - prev.x, ev.clientY - prev.y);
    });
    function release(ev) {
      delete pointers[ev.pointerId];
    }
    on(view, "pointerup", release);
    on(view, "pointercancel", release);
    on(
      view,
      "wheel",
      function (ev) {
        if (!ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        var r = view.getBoundingClientRect();
        zoomBy(Math.exp(-ev.deltaY / 300), ev.clientX - r.left, ev.clientY - r.top);
      },
      { passive: false },
    );

    /** Right along an arrow, left against it, up and down through the boxes in reading order. */
    function walk(from, key) {
      var i = nodes.indexOf(from);
      if (key === "ArrowUp" || key === "ArrowDown") return nodes[i + (key === "ArrowDown" ? 1 : -1)] || null;
      var out = key === "ArrowRight";
      var id = nodeId(from);
      var ends = [];
      edges.forEach(function (e) {
        if (out && edgeFrom(e) === id) ends = ends.concat(edgeTargets(e));
        else if (!out && edgeTargets(e).indexOf(id) >= 0) ends.push(edgeFrom(e));
      });
      var hit = ends.filter(function (end) {
        return byId[end];
      })[0];
      return hit ? byId[hit] : null;
    }
    var ARROWS = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] };
    on(host, "keydown", function (ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var key = ev.key;
      if (key === "Escape") {
        if (!pin && level < 0 && tip.hidden) return;
        ev.preventDefault();
        ev.stopPropagation();
        hideTip();
        stop();
        level = -1;
        hover = null;
        select(null);
        return;
      }
      var move = ARROWS[key];
      if (move && ev.shiftKey && zoom > 1) {
        ev.preventDefault();
        panBy(move[0], move[1]);
        return;
      }
      if (key === "f") toggleFit();
      else if (key === "+" || key === "=") zoomBy(1.25);
      else if (key === "-") zoomBy(1 / 1.25);
      else if (key === "0" && zoom > 1) resetZoom();
      else {
        var el = nodeAt(ev.target);
        if (!el) return;
        if (key === "Enter" || key === " ") {
          select(el);
        } else if (move) {
          var next = walk(el, key);
          if (!next) return;
          if (pin) select(next);
          next.focus();
        } else return;
      }
      ev.preventDefault();
    });

    return {
      svg: svg,
      select: function (id) {
        var el = id === null ? null : byId[id] || null;
        if (el !== pin) select(el);
      },
      destroy: function () {
        hideTip();
        clearMarks();
        while (undo.length) undo.pop()();
      },
    };
  }
  /* END diagramCore */

  w.customElements.define(
    "ui-diagram",
    class extends HTMLElement {
      connectedCallback() {
        if (!this.uiDiagram) this.uiDiagram = mountDiagram(this);
      }

      disconnectedCallback() {
        if (this.uiDiagram) this.uiDiagram.destroy();
        this.uiDiagram = null;
      }
    },
  );
})(window);
