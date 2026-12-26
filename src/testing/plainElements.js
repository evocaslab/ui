// "@evocaslab/ui/testing/plain-elements": the report on what an app's page still leaves unfinished. Plain JavaScript,
// because a consumer's Playwright test loads it from node_modules; types in plainElements.d.ts.

/**
 * Every unfinished thing on the page now shown; an empty list is a clean page. It needs a real browser (jsdom computes
 * no styles): `const problems = await page.evaluate(plainElementProblems)`. Self-contained on purpose, Playwright sends
 * the function's source to the page. Rules:
 *
 * - `plain-control`: a button, field, select or text area that looks exactly like the browser's default.
 * - `no-heading`: no visible main heading (`h1`).
 * - `no-description`: a main heading with no text under it that says what the page is for.
 * - `many-headings`: a second main heading outside a dialog.
 * - `many-primary`: more than one main action on the page (or inside one dialog).
 * - `hand-made`: a dialog, table, tab list, menu, tooltip, switch or alert that neither the kit nor Vuetify drew.
 *
 * An element (or a box around it) with `data-ui-plain="<reason>"` is left out; an empty reason does not count. An open
 * shadow root and a frame are not looked into.
 *
 * @param {Document} [root] the document to read, by default the page's own.
 */
export function plainElementProblems(root = document) {
  const view = root.defaultView ?? window;
  const problems = [];

  const excused = (element) => {
    const box = element.closest("[data-ui-plain]");
    return box !== null && (box.getAttribute("data-ui-plain") ?? "").trim() !== "";
  };
  const visible = (element) => {
    const style = view.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    if (element.closest("[hidden], [inert], [aria-hidden='true']") !== null) return false;
    const box = element.getBoundingClientRect();
    return box.width > 1 && box.height > 1;
  };
  const describe = (element) => {
    const id = element.id === "" ? "" : `#${element.id}`;
    const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`).join("");
    const text = (element.getAttribute("aria-label") ?? element.getAttribute("name") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${element.localName}${id}${classes}${text === "" ? "" : ` "${text}"`}`;
  };
  const report = (rule, element) => {
    problems.push({ rule, element: element === null ? "" : describe(element) });
  };
  const shown = (selector) => [...root.querySelectorAll(selector)].filter((element) => visible(element) && !excused(element));

  // The default look is read from a fresh control of the same kind in an empty frame, in the same colour scheme.
  const LOOK = ["appearance", "accent-color", "background-color", "border-top-style", "border-top-width", "border-top-color", "border-top-left-radius", "padding-top", "padding-left"];
  const frame = root.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  root.body.append(frame);
  const blank = frame.contentDocument;
  const defaults = new Map();
  const isPlain = (control) => {
    const own = view.getComputedStyle(control);
    const type = control.localName === "input" || control.localName === "button" ? control.type : "";
    const key = `${control.localName} ${type} ${own.colorScheme} ${String(control.disabled)}`;
    let base = defaults.get(key);
    if (base === undefined) {
      const sample = blank.createElement(control.localName);
      if (type !== "") sample.setAttribute("type", type);
      sample.disabled = control.disabled;
      blank.documentElement.style.colorScheme = own.colorScheme;
      blank.body.append(sample);
      const style = frame.contentWindow.getComputedStyle(sample);
      base = LOOK.map((name) => style.getPropertyValue(name));
      sample.remove();
      defaults.set(key, base);
    }
    return LOOK.every((name, index) => own.getPropertyValue(name) === base[index]);
  };
  if (blank !== null) {
    // A native checkbox or radio button is a finished control: the kit's own tables and panels use them as they are.
    for (const control of shown("button, input:not([type='hidden'], [type='checkbox'], [type='radio']), select, textarea")) {
      if (isPlain(control)) report("plain-control", control);
    }
  }
  frame.remove();

  const headings = shown("h1, [role='heading'][aria-level='1']");
  const [heading] = headings;
  if (heading === undefined) {
    if (!excused(root.body)) report("no-heading", null);
  } else {
    const described =
      (heading.getAttribute("aria-describedby") ?? "") !== "" ||
      heading.nextElementSibling?.localName === "p" ||
      (heading.parentElement !== root.body && (heading.parentElement?.querySelector(":scope > p") ?? null) !== null) ||
      [...((heading.closest("header") ?? heading.parentElement)?.querySelectorAll(".ui-page__subtitle, [data-ui-description]") ?? [])].some(visible);
    if (!described) report("no-description", heading);
  }
  // A page template brings its own `h1`; a shell title that stays one too gives the page two.
  for (const extra of headings.slice(1)) {
    if (extra.closest("dialog, [role='dialog'], [role='alertdialog']") === null) report("many-headings", extra);
  }

  const seen = new Set();
  for (const action of shown(".ui-action--primary")) {
    const scope = action.closest("dialog, [role='dialog'], [role='alertdialog']") ?? root.body;
    if (seen.has(scope)) report("many-primary", action);
    seen.add(scope);
  }

  // Drawn by a kit: the element, its parent or its grandparent carries a `ui-` or Vuetify `v-` class. A page wrapper
  // further out does not count, or a hand-made table inside a kit page would pass.
  const byKit = (element) =>
    [element, element.parentElement, element.parentElement?.parentElement].some(
      (node) => node !== null && node !== undefined && [...node.classList].some((name) => name.startsWith("ui-") || name.startsWith("v-")),
    );
  const WIDGETS = "dialog, table, [role='dialog'], [role='alertdialog'], [role='tablist'], [role='menu'], [role='tooltip'], [role='switch'], [role='alert']";
  for (const widget of shown(WIDGETS)) {
    if (!byKit(widget)) report("hand-made", widget);
  }

  return problems;
}
