// "@evocaslab/ui/testing/page-walk": opens an app's pages in every size, theme, language and amount of rows and says in
// words what is wrong with the look. Plain JavaScript, because a consumer's Playwright test loads it from node_modules;
// types and the options are in pageWalk.d.ts, the kinds in docs/usage.md.

const WIDTHS = [360, 768, 1280];
const THEMES = ["light", "dark"];
const LANGUAGES = ["en", "uk"];
const ROWS = ["empty", "one", "many"];
/** Below this width a page is used with a finger: touch is switched on and controls are measured. */
const TOUCH_BELOW = 1024;
const HEIGHT = 800;
/** Tab presses of one keyboard walk. */
const MAX_TABS = 60;
/** The layout shift score of one load that counts: half of what Core Web Vitals calls good (0.1). */
const JUMP = 0.05;

/** Runs in the page before its own scripts: keeps every layout shift that no key or click caused. */
function watchJumps() {
  window.__uiWalkJumps = [];
  if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) return;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.hadRecentInput) continue;
      const moved = entry.sources
        .filter((source) => source.node !== null)
        .map((source) => ({
          node: source.node.nodeType === Node.ELEMENT_NODE ? source.node : source.node.parentElement,
          by: Math.round(Math.max(Math.abs(source.currentRect.top - source.previousRect.top), Math.abs(source.currentRect.left - source.previousRect.left))),
        }));
      window.__uiWalkJumps.push({ value: entry.value, moved });
    }
  }).observe({ type: "layout-shift", buffered: true });
}

/** Runs in the page: waits until fonts are in and the layout holds still for five frames (at most two seconds). */
async function holdStill() {
  await document.fonts.ready;
  const size = () => `${String(document.documentElement.scrollWidth)} ${String(document.documentElement.scrollHeight)} ${String(document.getElementsByTagName("*").length)}`;
  const end = performance.now() + 2000;
  let last = "";
  for (let same = 0; same < 5 && performance.now() < end; ) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const now = size();
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

/** Runs in the page: ends what is still fading, so a colour is read where it stops, and keeps new fades away. */
function stopMotion() {
  if (window.__uiWalkStill !== true) {
    window.__uiWalkStill = true;
    // A constructed sheet, because a content security policy may refuse a style tag.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync("*, *::before, *::after { transition: none !important; scroll-behavior: auto !important; caret-color: auto; }");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  for (const animation of document.getAnimations()) {
    if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
  }
}

/**
 * Runs in the page: helpers and every reading of one state. Self-contained, Playwright sends its source.
 * `task.do` is "look" (the still faults), "jumps", "focus-start" or "focus-step".
 */
function read(task) {
  const describe = (element) => {
    const id = element.id === "" ? "" : `#${element.id}`;
    const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`).join("");
    const text = (element.getAttribute("aria-label") ?? element.getAttribute("name") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${element.localName}${id}${classes}${text === "" ? "" : ` "${text}"`}`;
  };
  // The same place in every row of a list has the same path, so a hundred rows are one finding with a count.
  const place = (element) => {
    const steps = [];
    for (let node = element; node !== null && node !== document.body && steps.length < 5; node = node.parentElement) {
      // Classes that only tell the theme or the open page would make one place two.
      const names = [...node.classList].filter((name) => !/theme|active|--(light|dark)$/u.test(name));
      steps.unshift(`${node.localName}${names.slice(0, 2).map((name) => `.${name}`).join("")}`);
    }
    return steps.join(" > ");
  };
  const excused = (kind, element) => task.allow.some((entry) => entry.kind === kind && element.closest(entry.selector) !== null);
  const found = [];
  const report = (kind, element, detail) => {
    if (!excused(kind, element)) found.push({ kind, element: describe(element), place: place(element), detail });
  };
  const px = (value) => `${String(Math.round(value))} px`;

  if (task.do === "jumps") {
    const total = window.__uiWalkJumps.reduce((sum, jump) => sum + jump.value, 0);
    if (total < task.jump) return found;
    const [worst] = window.__uiWalkJumps.toSorted((a, b) => b.value - a.value);
    const [moved] = worst.moved.filter((entry) => entry.node.isConnected).toSorted((a, b) => b.by - a.by);
    report("jump", moved?.node ?? document.body, `moves ${moved === undefined ? "" : `${px(moved.by)} `}while the page loads (shift score ${total.toFixed(2)})`);
    return found;
  }

  const FOCUSABLE = "a[href], button, input:not([type='hidden']), select, textarea, summary, [tabindex]";
  if (task.do === "focus-start" || task.do === "focus-step") {
    // Everything a focus mark may change, on the control, what is in it and the boxes around it.
    const LOOK = [
      "outline-style", "outline-width", "outline-color", "outline-offset", "box-shadow", "background-color", "background-image", "color", "opacity", "text-decoration-line",
      "text-decoration-thickness", "border-top-color", "border-bottom-color", "border-left-color", "border-top-width", "border-bottom-width", "border-left-width", "clip-path",
      "transform", "visibility", "width", "height",
    ];
    const lookOf = (element) => {
      const nodes = [element, ...[...element.querySelectorAll("*")].slice(0, 20)];
      for (let node = element.parentElement; node !== null && node !== document.body && nodes.length < 26; node = node.parentElement) nodes.push(node);
      return nodes
        .flatMap((node) => [null, "::before", "::after"].map((part) => getComputedStyle(node, part)))
        .map((style) => {
          const noOutline = style.outlineStyle === "none" || style.outlineWidth === "0px" || /^transparent$|^rgba\(.*, 0\)$|\/ 0\)$/u.test(style.outlineColor);
          return LOOK.map((name) => (noOutline && name.startsWith("outline") ? "" : style.getPropertyValue(name))).join("|");
        })
        .join("\n");
    };
    if (task.do === "focus-start") {
      document.activeElement?.blur?.();
      getSelection()?.removeAllRanges();
      window.scrollTo(0, 0);
      window.__uiWalkRest = new Map([...document.querySelectorAll(FOCUSABLE)].slice(0, 300).map((element) => [element, lookOf(element)]));
      window.__uiWalkSeen = new Set();
      return { found, more: window.__uiWalkRest.size > 0 };
    }
    const element = document.activeElement;
    // The end of the page, or a second round.
    if (element === null || element === document.body || window.__uiWalkSeen.has(element)) return { found, more: false };
    window.__uiWalkSeen.add(element);
    const rest = window.__uiWalkRest.get(element);
    if (rest !== undefined && rest === lookOf(element)) report("hidden-focus", element, "looks the same with the keyboard focus on it");
    return { found, more: true };
  }

  const root = document.documentElement;
  const styles = new Map();
  const styleOf = (element) => {
    if (!styles.has(element)) styles.set(element, getComputedStyle(element));
    return styles.get(element);
  };
  const shown = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && element.closest("[inert]") === null;
  const scrolls = (value) => value === "auto" || value === "scroll";
  const clips = (value) => value === "hidden" || value === "clip";

  // side-scroll: name the outermost boxes that stick out and are not inside a box with its own scroll bar.
  // A page whose root or body clips its overflow cannot be scrolled sideways: what sticks out there is `cut`.
  if (root.scrollWidth > root.clientWidth && ![root, document.body].some((element) => clips(styleOf(element).overflowX))) {
    const wide = [...document.body.querySelectorAll("*")].filter((element) => {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.right + window.scrollX <= root.clientWidth + 1 || !shown(element)) return false;
      for (let node = element.parentElement; node !== null && node !== document.body; node = node.parentElement) {
        if (styleOf(node).overflowX !== "visible") return false;
      }
      return true;
    });
    const outer = wide.filter((element) => !wide.some((other) => other !== element && element.contains(other)));
    const over = `the page is ${px(root.scrollWidth - root.clientWidth)} wider than the screen`;
    for (const element of outer.slice(0, 3)) report("side-scroll", element, `ends at ${px(element.getBoundingClientRect().right)}; ${over}`);
    if (outer.length === 0) report("side-scroll", document.body, over);
  }

  // Every shown piece of text with the boxes of its lines.
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!/[\p{L}\p{N}]/u.test(node.data) || element.closest("script, style, noscript, template, option, textarea, svg") !== null || !shown(element)) continue;
    const box = element.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) continue; // text for a screen reader only
    const style = styleOf(element);
    if (style.clipPath === "inset(50%)" || /^rect\((0px|1px), /u.test(style.clip)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()].filter((line) => line.width > 1 && line.height > 1);
    if (lines.length > 0) texts.push({ element, style, lines, size: Number.parseFloat(style.fontSize), visible: lines });
  }

  // cut: a line, or a part of it, lies outside a box that hides what does not fit.
  for (const text of texts) {
    let cut = "";
    let node = text.element;
    let frame = null;
    for (; node !== null; node = node.parentElement) {
      const style = node === text.element ? text.style : styleOf(node);
      const onPage = node === document.body || node === root;
      const hidesX = clips(style.overflowX);
      const hidesY = clips(style.overflowY) && !onPage;
      if (hidesX || hidesY) {
        frame = node.getBoundingClientRect();
        const before = text.visible;
        const left = onPage ? 0 : frame.left;
        const right = onPage ? root.clientWidth : frame.right;
        // A line box is taller than its letters: a quarter of the letter size may be hidden before a letter is.
        const slack = text.size / 4;
        const whole = (line) => (!hidesX || (line.left >= left - 2 && line.right <= right + 2)) && (!hidesY || (line.top >= frame.top - slack && line.bottom <= frame.bottom + slack));
        const gone = (line) => (hidesX && (line.right <= left + 1 || line.left >= right - 1)) || (hidesY && (line.bottom <= frame.top + 1 || line.top >= frame.bottom - 1));
        text.visible = before.filter((line) => !gone(line));
        // Hidden as a whole is a closed section or a slide of a carousel, not a cut.
        if (text.visible.length === 0) break;
        if (cut === "" && !before.every(whole)) {
          const full = [text.element, node].some((box) => box.closest("[title], [aria-label], [aria-describedby]") !== null);
          const dots = style.textOverflow === "ellipsis" || style.webkitLineClamp !== "none";
          if (!(dots && full)) cut = `${dots ? "ends in dots and the full text is nowhere" : "does not fit and is cut"}${node === text.element ? "" : ` by ${describe(node).split(" ")[0]}`}`;
        }
      }
      // What lies outside a box with a scroll bar can be reached; what is scrolled away is not seen now.
      if (!onPage && (scrolls(style.overflowX) || scrolls(style.overflowY))) {
        const view = node.getBoundingClientRect();
        text.visible = text.visible.filter((line) => line.right > view.left + 1 && line.left < view.right - 1 && line.bottom > view.top + 1 && line.top < view.bottom - 1);
        break;
      }
      if (style.position === "fixed") break;
    }
    if (cut !== "" && text.visible.length > 0) report("cut", text.element, cut);
  }

  const CONTROLS = "a[href], button, input:not([type='hidden']), select, textarea, summary, [role='button'], [role='tab'], [role='switch'], [role='checkbox'], [role='radio'], [role='menuitem'], [role='option']";
  const controls = [...document.querySelectorAll(CONTROLS)].filter((control) => shown(control) && control.getBoundingClientRect().width > 1 && control.getBoundingClientRect().height > 1);
  const opaque = (element) => styleOf(element).backgroundImage !== "none" || !/^transparent$|^rgba\(.*, 0(\.\d+)?\)$|\/ 0(\.\d+)?\)$/u.test(styleOf(element).backgroundColor);

  // cut, controls: a field or button that a box cuts at the side, or that sticks out of the card it is in.
  for (const control of controls) {
    if (["absolute", "fixed"].includes(styleOf(control).position)) continue;
    const box = control.getBoundingClientRect();
    for (let node = control.parentElement; node !== null && node !== document.body; node = node.parentElement) {
      const style = styleOf(node);
      if (scrolls(style.overflowX) || ["absolute", "fixed"].includes(style.position)) break;
      const card = clips(style.overflowX) || opaque(node) || Number.parseFloat(style.borderRightWidth) > 0;
      const frame = node.getBoundingClientRect();
      const past = Math.max(box.right - frame.right, frame.left - box.left);
      // Wholly outside is a closed drawer or a slide.
      if (!card || past <= 2 || box.left >= frame.right || box.right <= frame.left || frame.width <= 1) continue;
      report("cut", control, `${clips(style.overflowX) ? "is cut by" : "sticks out of"} ${describe(node).split(" ")[0]} (${px(past)})`);
      break;
    }
  }

  // double-scroll: a large box with its own scroll bar in a page (or a box) that scrolls the same way.
  const LAYERS = "dialog, [popover], [role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], [role='tooltip']";
  const scrollsDown = (element) => scrolls(styleOf(element).overflowY) && element.scrollHeight > element.clientHeight + 1;
  for (const element of document.body.querySelectorAll("*")) {
    if (!scrollsDown(element) || element.clientHeight < window.innerHeight / 2 || element.clientWidth < root.clientWidth / 2) continue;
    if (!shown(element) || element.closest(LAYERS) !== null || element.matches("textarea")) continue;
    let outer = root.scrollHeight > root.clientHeight + 1 && !clips(styleOf(root).overflowY) && !clips(styleOf(document.body).overflowY) ? "page" : "";
    for (let node = element.parentElement; node !== null && node !== document.body; node = node.parentElement) {
      if (styleOf(node).position === "fixed") outer = "";
      if (scrollsDown(node)) outer = describe(node).split(" ")[0];
    }
    if (outer !== "") report("double-scroll", element, `has its own scroll bar in a ${outer === "page" ? "page" : `box (${outer})`} that scrolls too`);
  }

  // covered: a bar or a message that stays on the screen lies on content no scrolling can bring out.
  const stays = (element) => {
    for (let node = element; node !== null; node = node.parentElement) {
      if (["fixed", "sticky"].includes(styleOf(node).position)) return node;
    }
    return null;
  };
  const coveredNow = (which) => {
    for (const { element, boxes } of [...controls.map((element) => ({ element, boxes: null })), ...texts.map((text) => ({ element: text.element, boxes: text }))]) {
      if (boxes !== null && (boxes.visible.length === 0 || element.closest(CONTROLS) !== null)) continue;
      const shift = boxes === null ? 0 : boxes.top - element.getBoundingClientRect().top;
      const box = boxes === null ? element.getBoundingClientRect() : boxes.visible[0];
      const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2 - shift];
      if (x < 0 || y < 0 || x >= root.clientWidth || y >= window.innerHeight) continue;
      const hit = document.elementFromPoint(x, y);
      if (hit === null || element.contains(hit) || hit.contains(element)) continue;
      const bar = stays(hit);
      if (bar === null || bar.contains(element) || bar.closest(LAYERS) !== null || bar.querySelector(LAYERS) !== null || !opaque(hit)) continue;
      const own = stays(element);
      const middle = bar.getBoundingClientRect().top + bar.getBoundingClientRect().height / 2;
      // At the top of the page only what hangs from the top stays in the way, at the end only what stands below.
      if (own === null && !which(middle)) continue;
      report("covered", element, `lies under ${describe(bar)}`);
    }
  };
  for (const text of texts) text.top = text.element.getBoundingClientRect().top;
  const start = [window.scrollX, window.scrollY];
  const end = root.scrollHeight - root.clientHeight;
  window.scrollTo(0, 0);
  coveredNow((middle) => end <= 1 || middle < window.innerHeight / 2);
  if (end > 1) {
    window.scrollTo(0, end);
    coveredNow((middle) => middle >= window.innerHeight / 2);
  }
  window.scrollTo(...start);

  // overlap: two texts of one layer on the same spot. A menu, a dialog or a fixed bar is another layer.
  const layerOf = (element) => stays(element) ?? element.closest(LAYERS);
  // One text lies on a filled box that does not hold the other: that box covers it, the letters do not mix.
  const covered = (one, other) => {
    for (let node = one; node !== null && !node.contains(other); node = node.parentElement) {
      if (opaque(node) && styleOf(node).position !== "static") return true;
    }
    return false;
  };
  const lines = texts.flatMap((text) => text.visible.map((line) => ({ text, line }))).toSorted((a, b) => a.line.top - b.line.top);
  const told = new Set();
  for (const [index, first] of lines.entries()) {
    for (let next = index + 1; next < lines.length && lines[next].line.top < first.line.bottom; next += 1) {
      const second = lines[next];
      const [one, other] = [first.text.element, second.text.element];
      if (one === other || told.has(other)) continue;
      const across = Math.min(first.line.right, second.line.right) - Math.max(first.line.left, second.line.left);
      const down = Math.min(first.line.bottom, second.line.bottom) - second.line.top;
      if (across <= 3 || down <= 0.35 * Math.min(first.line.height, second.line.height)) continue;
      if (layerOf(one) !== layerOf(other) || covered(one, other) || covered(other, one)) continue;
      told.add(other);
      report("overlap", other, `lies on ${describe(one)} (${px(across)} by ${px(down)})`);
    }
  }

  // low-contrast: the letters against every colour painted under them.
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const colours = new Map();
  const rgba = (value) => {
    if (!colours.has(value)) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = value;
      pen.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = pen.getImageData(0, 0, 1, 1).data;
      colours.set(value, [red, green, blue, alpha / 255]);
    }
    return colours.get(value);
  };
  const over = (top, bottom, alpha = top[3]) => [0, 1, 2].map((part) => top[part] * alpha + bottom[part] * (1 - alpha));
  const light = (colour) => {
    const [red, green, blue] = colour.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const canvasColour = rgba(styleOf(root).colorScheme.includes("dark") && matchMedia("(prefers-color-scheme: dark)").matches ? "rgb(18, 18, 18)" : "white");
  /** The letter colour and the colour under it, or null when a picture or a box from elsewhere is there. */
  const colourPair = (text, line) => {
    const chain = [];
    for (let node = text.element; node !== null; node = node.parentElement) chain.push(node);
    const [x, y] = [(Math.max(line.left, 0) + Math.min(line.right, root.clientWidth)) / 2, (line.top + line.bottom) / 2];
    for (const node of document.elementsFromPoint(x, y)) {
      if (!chain.includes(node) && !text.element.contains(node) && opaque(node)) return null;
    }
    let under = canvasColour;
    let letters = null;
    for (const node of chain.toReversed()) {
      const style = styleOf(node);
      if (style.backgroundImage !== "none" || style.mixBlendMode !== "normal" || style.filter !== "none") return null;
      const outside = under;
      const alpha = Number(style.opacity);
      under = over(rgba(style.backgroundColor), under);
      // A half see-through box mixes itself with what is behind it, its letters too (nested ones are near enough).
      if (alpha < 1) under = over(under, outside, alpha);
      if (node === text.element) letters = over(rgba(style.color), under, rgba(style.color)[3] * chain.reduce((product, each) => product * Number(styleOf(each).opacity), 1));
    }
    return [letters, under];
  };
  for (const text of texts) {
    if (text.visible.length === 0 || text.element.closest(":disabled, [aria-disabled='true'], [aria-hidden='true']") !== null) continue;
    if (text.element.closest("label")?.control?.disabled === true || text.style.backgroundClip === "text") continue;
    const pair = colourPair(text, text.visible[0]);
    if (pair === null) continue;
    const [bright, dim] = [light(pair[0]), light(pair[1])].toSorted((a, b) => b - a);
    const ratio = (bright + 0.05) / (dim + 0.05);
    const large = text.size >= 24 || (text.size >= 18.66 && Number(text.style.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    if (ratio < need - 0.05) report("low-contrast", text.element, `contrast ${ratio.toFixed(1)}, needs ${String(need)}`);
  }

  // repainted: an element rule outside every cascade layer changes the colours of a library control. Each such rule that
  // matches the control is switched off for a moment: what differs then is not the library's own look.
  const splitList = (selector) => {
    const parts = [""];
    let depth = 0;
    for (const char of selector) {
      if (char === "(" || char === "[") depth += 1;
      else if (char === ")" || char === "]") depth -= 1;
      if (char === "," && depth === 0) parts.push("");
      else parts[parts.length - 1] += char;
    }
    return parts.map((part) => part.trim());
  };
  // An element rule: the styled thing is named by its tag, with no class or id of its own. The library's rules and
  // Vuetify's name theirs (`.ui-`, `.v-`), also where the last step is a bare tag.
  const byTag = (part) => {
    const open = part.replace(/\[[^\]]*\]/gu, "").replace(/:(?:not|where)\((?:[^()]|\([^()]*\))*\)/gu, "");
    const subject = open.replace(/\((?:[^()]|\([^()]*\))*\)/gu, "").trim().split(/[\s>+~]+/u).at(-1);
    return /^[a-z]/iu.test(subject) && !/[.#]/u.test(subject) && !/\.(?:ui|v)-/u.test(open);
  };
  const suspects = [];
  const collect = (rules) => {
    for (const rule of rules) {
      if (window.CSSLayerBlockRule !== undefined && rule instanceof CSSLayerBlockRule) continue;
      if (rule instanceof CSSStyleRule) {
        const parts = splitList(rule.selectorText).filter(byTag);
        if (parts.length > 0) suspects.push({ rule, parts });
      } else if (rule instanceof CSSImportRule) {
        if (typeof rule.layerName !== "string" && rule.styleSheet !== null) collectSheet(rule.styleSheet);
      } else if (rule instanceof CSSMediaRule) {
        if (matchMedia(rule.conditionText).matches) collect(rule.cssRules);
      } else if (rule.cssRules !== undefined) {
        collect(rule.cssRules);
      }
    }
  };
  const collectSheet = (sheet) => {
    try {
      collect(sheet.cssRules);
    } catch (error) {
      // A stylesheet from another origin may not be read.
      if (error.name !== "SecurityError") throw error;
    }
  };
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    if (!sheet.disabled) collectSheet(sheet);
  }
  const paint = (control) => {
    const style = getComputedStyle(control);
    const border = style.borderTopStyle === "none" && style.borderBottomStyle === "none" ? "none" : `${style.borderTopStyle} ${style.borderTopColor} ${style.borderBottomColor}`;
    return { "text colour": style.color, background: style.backgroundColor, "background image": style.backgroundImage, border };
  };
  for (const control of controls) {
    if (![...control.classList].some((name) => name.startsWith("ui-"))) continue;
    const matching = suspects.filter(({ parts }) => parts.some((part) => !part.includes("::") && control.matches(part)));
    if (matching.length === 0) continue;
    const seen = paint(control);
    const selectors = matching.map(({ rule }) => rule.selectorText);
    for (const { rule } of matching) rule.selectorText = ":not(*)";
    const own = paint(control);
    for (const [index, { rule }] of matching.entries()) rule.selectorText = selectors[index];
    const changed = Object.keys(own).filter((name) => own[name] !== seen[name]);
    if (changed.length > 0) report("repainted", control, `${changed.map((name) => `${name} ${seen[name]} instead of ${own[name]}`).join(", ")}, from ${selectors.join(" and ")}`);
  }

  // small-target: a finger needs 44 px. Only where the page is used with one.
  if (matchMedia("(pointer: coarse)").matches) {
    const at = [window.scrollX, window.scrollY];
    for (const control of document.querySelectorAll(CONTROLS)) {
      if (!shown(control) && !control.matches("input")) continue;
      if (control.matches(":disabled, [aria-disabled='true']") || control.closest("[inert], [aria-hidden='true']") !== null || control.parentElement.closest(CONTROLS) !== null) continue;
      // A label works like its control, so a small box with a long label is a large target; so does Vuetify's drawn field.
      const parts = [control, ...(control.labels ?? []), control.closest(".v-field") ?? control].filter(shown);
      const boxes = parts.map((part) => part.getBoundingClientRect()).filter((box) => box.width > 1 && box.height > 1);
      if (boxes.length === 0) continue;
      const wide = Math.max(...boxes.map((box) => box.right)) - Math.min(...boxes.map((box) => box.left));
      const high = Math.max(...boxes.map((box) => box.bottom)) - Math.min(...boxes.map((box) => box.top));
      if (wide >= 43.5 && high >= 43.5) continue;
      // A link inside a sentence has the height of its line (WCAG 2.5.8 leaves it out too).
      const line = control.closest("p, li, dd, td, figcaption, blockquote, label, small, span, div");
      const beside = line === null ? "" : [...line.childNodes].filter((node) => !node.contains(control)).map((node) => node.textContent ?? "").join("");
      if (control.localName === "a" && styleOf(control).display === "inline" && /[\p{L}\p{N}]{2}/u.test(beside)) continue;
      // The area may be larger than the box (a ::before): ask the browser what lies 21 px from the middle.
      control.scrollIntoView({ block: "center", inline: "nearest" });
      const box = control.getBoundingClientRect();
      const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
      const hits = (dx, dy) => {
        const hit = document.elementFromPoint(x + dx, y + dy);
        return hit !== null && parts.some((part) => part === hit || part.contains(hit));
      };
      if ((wide >= 43.5 || (hits(-21, 0) && hits(21, 0))) && (high >= 43.5 || (hits(0, -21) && hits(0, 21)))) continue;
      report("small-target", control, `is ${String(Math.round(wide))} x ${String(Math.round(high))} px, a finger needs 44 x 44`);
    }
    window.scrollTo(...at);
  }

  return found;
}

/** Runs in the page: what tells one theme from another, and the language the page says it is in. */
function readState() {
  const boxes = [document.documentElement, document.body, ...document.querySelectorAll("body > *, body > * > *, h1, main")];
  return {
    language: document.documentElement.lang,
    colours: boxes.map((box) => `${getComputedStyle(box).backgroundColor} ${getComputedStyle(box).color}`).join(";"),
  };
}

/** Switches finger use on or off where the browser can (Chromium); elsewhere the context's own `hasTouch` stands. */
async function touchSwitch(page) {
  if (page.context().browser()?.browserType().name() !== "chromium") return () => Promise.resolve();
  const session = await page.context().newCDPSession(page);
  return (enabled) => session.send("Emulation.setTouchEmulationEnabled", { enabled });
}

const words = (states, all, name) => {
  const seen = all.filter((value) => states.some((state) => state[name] === value));
  return seen.length === all.length ? "" : seen.join(" and ");
};

/** See pageWalk.d.ts. */
export async function walkPages(context, options) {
  const { setUp, ready, setTheme = (page, theme) => page.emulateMedia({ colorScheme: theme }), allow = [] } = options;
  const widths = options.widths ?? WIDTHS;
  const themes = options.themes ?? THEMES;
  const languages = options.languages ?? LANGUAGES;
  for (const entry of allow) {
    if (entry.reason.trim() === "") throw new Error(`walkPages: "${entry.selector}" is allowed without a reason`);
  }
  const findings = [];

  for (const item of options.pages) {
    const { path, rows = options.rows ?? ROWS } = typeof item === "string" ? { path: item } : item;
    const merged = new Map();
    const add = (raw, state) => {
      const counts = new Map();
      for (const { kind, element, place, detail } of raw) {
        const key = `${kind} ${place}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
        const entry = merged.get(key) ?? { kind, page: path, element, place, detail, count: 1, states: [] };
        entry.count = Math.max(entry.count, counts.get(key));
        if (!entry.states.includes(state)) entry.states.push(state);
        merged.set(key, entry);
      }
    };

    for (const [languageIndex, language] of languages.entries()) {
      for (const [rowsIndex, amount] of rows.entries()) {
        // One load per language and amount of rows; the other sizes and the theme are changed on the open page. The
        // width of the load goes round, so loading is seen at every width.
        const loadWidth = widths[(languageIndex + rowsIndex) % widths.length];
        const stateAt = (width, theme) => ({ width, theme, language, rows: amount });
        const page = await context.newPage();
        try {
          const touch = await touchSwitch(page);
          await page.addInitScript(watchJumps);
          await page.setViewportSize({ width: loadWidth, height: HEIGHT });
          await touch(loadWidth < TOUCH_BELOW);
          await setUp(page, { path, ...stateAt(loadWidth, themes[0]) });
          await page.emulateMedia({ colorScheme: themes[0] });
          await page.goto(path);
          // An open event stream never goes idle; `ready` then says when the page is there.
          await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
          await ready?.(page, { path, ...stateAt(loadWidth, themes[0]) });
          await page.evaluate(holdStill);
          add(await page.evaluate(read, { do: "jumps", allow, jump: JUMP }), stateAt(loadWidth, themes[0]));

          const looks = new Map();
          for (const theme of themes) {
            await setTheme(page, theme);
            for (const width of [loadWidth, ...widths.filter((each) => each !== loadWidth)]) {
              const state = stateAt(width, theme);
              await touch(width < TOUCH_BELOW);
              await page.setViewportSize({ width, height: HEIGHT });
              await page.evaluate(stopMotion);
              await page.evaluate(holdStill);
              let raw = await page.evaluate(read, { do: "look", allow });
              if (raw.length > 0) {
                // A busy machine paints late: only what a second reading finds again counts.
                await page.waitForTimeout(150);
                await page.evaluate(holdStill);
                const again = await page.evaluate(read, { do: "look", allow });
                raw = again.filter((one) => raw.some((other) => other.kind === one.kind && other.place === one.place));
              }
              add(raw, state);
              if (width === loadWidth) {
                const { language: shownLanguage, colours } = await page.evaluate(readState);
                looks.set(theme, colours);
                if (!shownLanguage.toLowerCase().startsWith(language.toLowerCase())) {
                  add([{ kind: "not-switched", element: "html", place: `language ${language}`, detail: `asked for "${language}", the page says lang="${shownLanguage}"` }], state);
                }
                // The keyboard walk needs one language: a focus mark does not depend on the words.
                if (languageIndex === 0) {
                  let step = await page.evaluate(read, { do: "focus-start", allow });
                  for (let press = 0; step.more && press < MAX_TABS; press += 1) {
                    await page.keyboard.press("Tab");
                    step = await page.evaluate(read, { do: "focus-step", allow });
                    add(step.found, state);
                  }
                  await page.evaluate(() => {
                    document.activeElement?.blur?.();
                    window.scrollTo(0, 0);
                  });
                }
              }
            }
          }
          if (looks.size > 1 && new Set(looks.values()).size === 1) {
            add([{ kind: "not-switched", element: "html", place: "theme", detail: `has the same colours in ${themes.join(" and ")}` }], stateAt(loadWidth, themes[0]));
          }
        } finally {
          await page.close();
        }
      }
    }

    for (const { states, ...entry } of merged.values()) {
      const px = words(states, widths, "width");
      const where = [px === "" ? "" : `${px} px`, words(states, themes, "theme"), words(states, languages, "language"), words(states, rows, "rows")].filter((part) => part !== "");
      findings.push({ ...entry, where: where.length === 0 ? "everywhere" : where.join(", ") });
    }
  }
  return findings;
}

/** One line per finding, to print or to put in an `expect`. */
export function walkLines(findings) {
  return findings.map(
    ({ kind, page, element, detail, count, where }) => `${page}: ${kind}: ${element}${count > 1 ? ` (${String(count)} of them)` : ""} ${detail} [${where}]`,
  );
}
