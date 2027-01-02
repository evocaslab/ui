// One behaviour spec, two implementations (docs/diagram.md): the static `<ui-diagram>` of `src/static/diagram.js` and
// `UiDiagram.vue`. Every test below runs against both.
import { mount } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick } from "vue";

import UiDiagram from "../src/UiDiagram.vue";
import { axeOptions } from "./helpers";

const source = readFileSync(resolve(process.cwd(), "src/static/diagram.js"), "utf8");

const box = (id: string, name: string, extra = ""): string =>
  `<g class="node" data-id="${id}"><title>${name}</title><desc>${extra}</desc><rect width="10" height="10"/></g>`;
const line = (from: string, to: string): string => `<g class="edge" data-from="${from}" data-to="${to}"><path d="M0,0 L1,1"/></g>`;
// a -> b -> c, and d -> b
const svg = `<svg data-atlas="demo" viewBox="0 0 100 100" role="img" aria-label="Demo">
  ${line("a", "b")}${line("b", "c")}${line("d", "b")}
  ${box("a", "Alpha", "from desc")}${box("b", "Beta")}${box("c", "Gamma")}${box("d", "Delta")}
  <g class="lane" role="button" tabindex="0"><text>Lane</text></g></svg>
  <script type="application/json">{ "boxes": { "b": { "text": "from the data block" } } }</script>`;

interface Mounted {
  root: HTMLElement;
  unmount: () => void;
}

const mounts: Mounted[] = [];
let defined = false;

// An atlas C4 trunk: one line from `a` that ends at both `b` and `c`.
const trunk = `<svg data-atlas="c4" viewBox="0 0 100 100" role="img" aria-label="Demo">
  <g class="trunk" data-source="a" data-to="b c"><path d="M0,0 L1,1"/></g>
  ${box("a", "Alpha")}${box("b", "Beta")}${box("c", "Gamma")}</svg>`;

function mountStatic(markup = svg): Mounted {
  if (!defined) {
    (0, eval)(source);
    defined = true;
  }
  const root = document.createElement("ui-diagram");
  root.innerHTML = markup;
  document.body.append(root);
  return {
    root,
    unmount: () => {
      root.remove();
    },
  };
}

function mountVue(markup = svg): Mounted {
  const Fixture = defineComponent({ render: () => h(UiDiagram, null, { default: () => h("div", { innerHTML: markup }) }) });
  const wrapper = mount(Fixture, { attachTo: document.body });
  return {
    root: wrapper.element as HTMLElement, // reason: the component's root element
    unmount: () => {
      wrapper.unmount();
    },
  };
}

afterEach(() => {
  for (const m of mounts.splice(0)) m.unmount();
  document.body.innerHTML = "";
});

for (const [name, make] of [
  ["static ui-diagram", mountStatic],
  ["UiDiagram.vue", mountVue],
] as const) {
  describe(name, () => {
    const start = (markup?: string): { root: HTMLElement; node: (id: string) => SVGElement; button: (dg: string) => HTMLButtonElement } => {
      const m = make(markup);
      mounts.push(m);
      const find = <T extends Element>(selector: string): T => {
        const found = m.root.querySelector<T>(selector);
        if (found === null) throw new Error(`nothing matches ${selector}`);
        return found;
      };
      return {
        root: m.root,
        node: (id) => find<SVGElement>(`[data-id="${id}"]`),
        button: (dg) => find<HTMLButtonElement>(`button[data-dg="${dg}"]`),
      };
    };
    const press = (el: Element, key: string, init: KeyboardEventInit = {}): void => {
      el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
    };
    const classes = (el: Element): string[] => [...el.classList].filter((c) => c.startsWith("ui-dg-") && c !== "ui-dg-node" && c !== "ui-dg-edge");
    const status = (root: HTMLElement): string => root.querySelector('[role="status"]')?.textContent ?? "";

    it("makes boxes named buttons and leaves other controls of the picture out", () => {
      const { root, node } = start();
      const a = node("a");
      expect(a.getAttribute("role")).toBe("button");
      expect(a.getAttribute("tabindex")).toBe("0");
      expect(a.getAttribute("aria-label")).toBe("Alpha");
      expect(a.getAttribute("aria-pressed")).toBe("false");
      expect(root.querySelector(".lane")?.getAttribute("role")).toBeNull();
      expect(root.querySelector("svg")?.getAttribute("role")).toBe("group");
    });

    it("pins a box on Enter, lights both directions and clears on Escape", () => {
      const { root, node } = start();
      const b = node("b");
      press(b, "Enter");
      expect(b.getAttribute("aria-pressed")).toBe("true");
      expect(classes(node("a"))).toContain("ui-dg-up");
      expect(classes(node("d"))).toContain("ui-dg-up");
      expect(classes(node("c"))).toContain("ui-dg-down");
      expect(status(root)).toBe("Beta: 2 before it, 1 after it. Escape clears.");
      press(b, "Escape");
      expect(b.getAttribute("aria-pressed")).toBe("false");
      expect(classes(node("c"))).toEqual([]);
    });

    it("pins on click, unpins on the same box, and reports it", () => {
      const { root, node } = start();
      const seen: (string | null)[] = [];
      root.addEventListener("ui-diagram-select", (e) => {
        seen.push((e as CustomEvent<{ id: string | null }>).detail.id); // reason: the core's own event
      });
      const c = node("c");
      c.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      c.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(seen).toEqual(["c", null]);
    });

    it("walks the graph with the arrow keys and carries the pin", () => {
      const { node } = start();
      const a = node("a");
      press(a, "Enter");
      press(a, "ArrowRight");
      expect(node("b").getAttribute("aria-pressed")).toBe("true");
      expect(document.activeElement).toBe(node("b"));
      press(node("b"), "ArrowLeft");
      expect(node("a").getAttribute("aria-pressed")).toBe("true");
    });

    it("steps through breadth-first and wraps back to nothing", () => {
      const { root, node, button } = start();
      button("next").click();
      expect(status(root)).toBe("Step 1 of 3: Alpha, Delta");
      button("next").click();
      expect(status(root)).toBe("Step 2 of 3: Beta");
      expect(classes(node("a"))).toEqual(["ui-dg-seen"]);
      button("next").click();
      button("next").click();
      expect(status(root)).toBe("Hover or select a box to trace its path. Escape clears.");
      button("back").click();
      expect(status(root)).toBe("Step 3 of 3: Gamma");
    });

    it("starts the steps at the marked box only, not also at the boxes no line points to", () => {
      // a -> b -> c with b marked
      const { root, button } = start(`<svg data-atlas="demo" viewBox="0 0 100 100" role="img" aria-label="Demo">
        ${line("a", "b")}${line("b", "c")}
        ${box("a", "Alpha")}${box("b", "Beta").replace('class="node"', 'class="node atlas-initial"')}${box("c", "Gamma")}</svg>`);
      button("next").click();
      expect(status(root)).toBe("Step 1 of 2: Beta");
      button("next").click();
      expect(status(root)).toBe("Step 2 of 2: Gamma");
    });

    it("lights, steps and walks to both targets of a trunk", () => {
      const { root, node, button } = start(trunk);
      button("next").click();
      expect(status(root)).toBe("Step 1 of 2: Alpha");
      button("next").click();
      expect(status(root)).toBe("Step 2 of 2: Beta, Gamma");
      const a = node("a");
      press(a, "Escape");
      press(a, "Enter");
      expect(classes(node("b"))).toContain("ui-dg-down");
      expect(classes(node("c"))).toContain("ui-dg-down");
      expect(status(root)).toBe("Alpha: 0 before it, 2 after it. Escape clears.");
      press(a, "ArrowRight");
      expect(node("b").getAttribute("aria-pressed")).toBe("true");
      press(node("b"), "ArrowLeft");
      expect(a.getAttribute("aria-pressed")).toBe("true");
      press(node("c"), "ArrowLeft");
      expect(document.activeElement).toBe(a);
    });

    it("zooms with + and -, resets with 0 and toggles fit with f", () => {
      const { root, node, button } = start();
      const host = root.matches(".ui-dg") ? root : root.querySelector(".ui-dg");
      expect(host).not.toBeNull();
      press(node("a"), "+");
      expect(host?.getAttribute("data-zoom")).toBe("125");
      expect(button("reset").getAttribute("aria-disabled")).toBe("false");
      press(node("a"), "0");
      expect(host?.getAttribute("data-zoom")).toBe("100");
      press(node("a"), "f");
      expect(button("fit").getAttribute("aria-pressed")).toBe("true");
      press(node("a"), "f", { ctrlKey: true });
      expect(button("fit").getAttribute("aria-pressed")).toBe("true");
    });

    it("shows the box text on focus and drops it on Escape", () => {
      const { root, node } = start();
      const b = node("b");
      b.focus();
      const tip = root.querySelector<HTMLElement>('[role="tooltip"]');
      expect(tip?.hidden).toBe(false);
      expect(tip?.textContent).toBe("Betafrom the data block");
      expect(b.getAttribute("aria-describedby")).toBe(tip?.id);
      press(b, "Escape");
      expect(tip?.hidden).toBe(true);
      node("a").focus();
      expect(tip?.textContent).toBe("Alphafrom desc");
    });

    it("speaks Ukrainian under lang=uk", async () => {
      document.documentElement.lang = "uk";
      try {
        const { button } = start();
        await nextTick();
        expect(button("fit").textContent).toBe("Вмістити в екран");
      } finally {
        document.documentElement.lang = "";
      }
    });

    it("passes axe", async () => {
      const { root } = start();
      const result = await axe.run(root, axeOptions);
      expect(result.violations).toEqual([]);
    });
  });
}

describe("UiDiagram.vue, a replaced picture", () => {
  it("takes up a picture the app puts in place of the first", async () => {
    const m = mountVue();
    mounts.push(m);
    const slot = m.root.firstElementChild;
    if (slot === null) throw new Error("no slot content");
    slot.innerHTML = trunk;
    // The observer runs as a microtask.
    await new Promise((done) => {
      setTimeout(done, 0);
    });
    expect(m.root.querySelector('[data-id="a"]')?.getAttribute("role")).toBe("button");
    expect(m.root.querySelectorAll(".ui-dg-bar")).toHaveLength(1);
  });
});

describe("ui-diagram", () => {
  it("puts the markup back when it leaves the page", () => {
    const m = mountStatic();
    const original = m.root.querySelector("svg")?.outerHTML;
    m.unmount();
    expect(m.root.querySelector("svg")?.outerHTML).not.toContain("ui-dg");
    expect(m.root.querySelector("title")).not.toBeNull();
    expect(original).toContain("ui-dg");
  });
});
