import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";

import { type SortLevel, UiColumnsMenu, UiDataTable, UiLayoutToggle, UiLazySection, UiRowActions, UiSortChips } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const global = { plugins: [vuetify()] };
interface Row {
  id: string;
  name: string;
  age: number;
}
const rows: Row[] = [
  { id: "1", name: "Alex", age: 41 },
  { id: "2", name: "Sam", age: 29 },
];
const columns = [
  { key: "name", label: "Name", sortable: true },
  { key: "age", label: "Age", align: "end" as const },
];

function table(props: Record<string, unknown> = {}, slots?: Record<string, string>) {
  return mountAttached(UiDataTable, { props: { columns, rows, rowKey: (row: Row) => row.id, caption: "People", ...props }, slots, global });
}

describe("UiDataTable selection", () => {
  it("adds named checkboxes and a header checkbox, and emits the selected keys", async () => {
    const w = table({ selectable: true, selected: ["1"] });
    const boxes = w.findAll("input[type=checkbox]");
    expect(boxes).toHaveLength(3);
    expect(boxes[1]?.attributes("aria-label")).toBe("Select Alex");
    expect((boxes[1]?.element as HTMLInputElement).checked).toBe(true);
    expect((boxes[2]?.element as HTMLInputElement).checked).toBe(false);
    expect((boxes[0]?.element as HTMLInputElement).indeterminate).toBe(true);
    await boxes[2]?.setValue(true);
    expect(w.emitted("update:selected")?.at(-1)).toEqual([["1", "2"]]);
    await boxes[0]?.setValue(true);
    expect(w.emitted("update:selected")?.at(-1)).toEqual([["1", "2"]]);
    expect(w.find("tbody tr").classes()).toContain("ui-datatable__row--selected");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("has no checkbox column unless selectable, and clears the shown rows from the header", async () => {
    expect(table().find("input[type=checkbox]").exists()).toBe(false);
    const w = table({ selectable: true, selected: ["1", "2", "9"], rowLabel: (row: Row) => `${row.name}!` });
    expect(w.findAll("input[type=checkbox]")[1]?.attributes("aria-label")).toBe("Select Alex!");
    await w.findAll("input[type=checkbox]")[0]?.setValue(false);
    expect(w.emitted("update:selected")?.at(-1)).toEqual([["9"]]);
  });
});

describe("UiDataTable", () => {
  it("is a real table with headers and cell text, passes axe, and shows the empty text", async () => {
    const w = table({ sort: { key: "name", desc: false } });
    expect(w.findAll("th").map((th) => th.attributes("aria-sort") ?? "-")).toEqual(["ascending", "-"]);
    expect(w.findAll("tbody tr")).toHaveLength(2);
    expect(w.findAll("td").map((td) => td.text())).toEqual(["Alex", "41", "Sam", "29"]);
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
    expect(table({ rows: [] }).find(".ui-datatable__empty").text()).toBe("Ready for your first item.");
  });

  it("emits sort from the header button", async () => {
    const w = table();
    await w.find(".ui-datatable__sort").trigger("click");
    expect(w.emitted("sort")).toEqual([["name"]]);
  });

  it("opens a clickable row on click, Enter and Space, but not from a button inside it", async () => {
    const w = table({ clickable: true }, { actions: "<button type='button'>Act</button> <a href='#more'>More</a>" });
    const first = w.findAll("tbody tr")[0];
    expect(first?.attributes("tabindex")).toBe("0");
    await first?.trigger("click");
    await first?.trigger("keydown", { key: "Enter" });
    await first?.trigger("keydown", { key: " " });
    expect(w.emitted("rowClick")).toHaveLength(3);
    await w.find("tbody button").trigger("click");
    for (const inside of ["tbody button", "tbody a"]) {
      for (const key of ["Enter", " "]) await w.find(inside).trigger("keydown", { key });
    }
    expect(w.emitted("rowClick")).toHaveLength(3);
    expect(table().find("tbody tr").attributes("tabindex")).toBeUndefined();
  });

  it("is usable at 375 px (scrolls inside its wrapper)", () => {
    window.innerWidth = 375;
    const w = table();
    expect(w.find(".ui-datatable").exists()).toBe(true);
    const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
    expect(css).toMatch(/\.ui-datatable \{[^}]*overflow-x: auto/);
  });
});

describe("UiColumnsMenu", () => {
  it("toggles columns in order, keeps a locked one on, resets, and passes axe", async () => {
    const defs = [
      { key: "a", label: "A", locked: true },
      { key: "b", label: "B" },
      { key: "c", label: "C" },
    ];
    const w = mountAttached(UiColumnsMenu, { props: { columns: defs, modelValue: ["a", "c"] }, global });
    const boxes = w.findAll("input");
    expect(boxes.map((box) => (box.element as HTMLInputElement).checked)).toEqual([true, false, true]);
    expect(boxes[0]?.attributes("disabled")).toBeDefined();
    await boxes[1]?.setValue(true);
    expect(w.emitted("update:modelValue")?.[0]).toEqual([["a", "b", "c"]]);
    await w.findAll("button").find((button) => button.text() === "Reset columns")?.trigger("click");
    expect(w.emitted("reset")).toHaveLength(1);
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
  });

  const abc = [
    { key: "a", label: "A" },
    { key: "b", label: "B" },
    { key: "c", label: "C" },
    { key: "d", label: "D" },
  ];
  function menu(initial: string[]) {
    const visible = ref(initial);
    const w = mountAttached(
      defineComponent({
        setup: () => () => h(UiColumnsMenu, { columns: abc, modelValue: visible.value, "onUpdate:modelValue": (keys: string[]) => (visible.value = keys) }),
      }),
      { global },
    );
    const rows = () => w.findAll(".ui-columns__row").map((row) => row.attributes("data-column"));
    return { w, visible, rows };
  }

  it("moves a column up and down, emits the new order, and keeps focus on the moved column", async () => {
    const { w, visible, rows } = menu(["a", "b", "c"]);
    // Only shown columns move; the first has no "up", the last shown no "down".
    expect(w.find("[aria-label='Move A up']").exists()).toBe(false);
    expect(w.find("[aria-label='Move C down']").exists()).toBe(false);
    expect(w.find("[aria-label='Move D up']").exists()).toBe(false);
    await w.find("[aria-label='Move C up']").trigger("click");
    expect(visible.value).toEqual(["a", "c", "b"]);
    // Hidden D stays after C, the column before it in `columns`.
    expect(rows()).toEqual(["a", "c", "d", "b"]);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move C up");
    // C reaches the top, so its "up" goes away and focus moves to its other button.
    await w.find("[aria-label='Move C up']").trigger("click");
    expect(visible.value).toEqual(["c", "a", "b"]);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move C down");
    await w.find("[aria-label='Move A down']").trigger("click");
    expect(visible.value).toEqual(["c", "b", "a"]);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move A up");
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
  });

  it("closes on Escape and gives the focus back to its button", async () => {
    const { w } = menu(["a", "b"]);
    const details = w.get<HTMLDetailsElement>("details");
    details.element.open = true;
    (w.get("input").element as HTMLInputElement).focus(); // reason: the first checkbox of the panel
    await w.get("input").trigger("keydown", { key: "Escape" });
    expect(details.element.open).toBe(false);
    expect(document.activeElement).toBe(w.get("summary").element);
  });

  it("keeps the user's order when a column is shown or hidden, a hidden one after its neighbour", async () => {
    const { w, visible, rows } = menu(["c", "a"]);
    // B follows A and D follows C, the column before each in `columns`.
    expect(rows()).toEqual(["c", "d", "a", "b"]);
    await w.find("[data-column='b'] input").setValue(true);
    expect(visible.value).toEqual(["c", "a", "b"]);
    await w.find("[data-column='c'] input").setValue(false);
    expect(visible.value).toEqual(["a", "b"]);
    expect(rows()).toEqual(["a", "b", "c", "d"]);
  });
});

describe("UiDataTable column order", () => {
  it("renders the columns in the order it is given", () => {
    const w = table({ columns: [columns[1], columns[0]] });
    expect(w.findAll("th").map((th) => th.text().replace(/[↑↓↕]/g, "").trim())).toEqual(["Age", "Name"]);
    expect(w.find("tbody tr").findAll("td").map((td) => td.text())).toEqual(["41", "Alex"]);
  });
});

describe("UiLayoutToggle", () => {
  it("is a pressed-button group that switches the model", async () => {
    const w = mountAttached(UiLayoutToggle, { props: { modelValue: "table" }, global });
    expect(w.findAll("button").map((b) => b.attributes("aria-pressed"))).toEqual(["false", "true"]);
    await w.findAll("button")[0]?.trigger("click");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["cards"]);
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiSortChips", () => {
  const fields = ["name", "age"] as const;
  const label = (field: string) => field.toUpperCase();

  it("flips, removes (only with several levels) and adds a level", async () => {
    const w = mountAttached(UiSortChips, { props: { fields, label, modelValue: [{ field: "name", desc: false }] }, global });
    expect(w.text()).toContain("NAME");
    expect(w.text()).toContain("ascending");
    expect(w.find("[aria-label^='Remove sort']").exists()).toBe(false);
    await w.find("button").trigger("click");
    expect(w.emitted("update:modelValue")?.[0]).toEqual([[{ field: "name", desc: true }]]);
    const select = w.find("select");
    await select.setValue("age");
    expect(w.emitted("update:modelValue")?.[1]).toEqual([
      [
        { field: "name", desc: true },
        { field: "age", desc: false },
      ],
    ]);

    const two = mountAttached(UiSortChips, {
      props: {
        fields,
        label,
        modelValue: [
          { field: "name", desc: false },
          { field: "age", desc: true },
        ],
      },
      global,
    });
    expect(two.find("select").exists()).toBe(false);
    await two.find("[aria-label='Remove sort AGE']").trigger("click");
    expect(two.emitted("update:modelValue")?.[0]).toEqual([[{ field: "name", desc: false }]]);
    expect((await axe.run(two.element, axeOptions)).violations).toEqual([]);
  });

  /** A host that keeps the levels in a ref, like an app's `v-model`; `emitted` collects every update. */
  function mountLevels(levels: SortLevel[], allFields: readonly string[] = fields) {
    const emitted: SortLevel[][] = [];
    const Host = defineComponent(() => {
      const model = ref(levels);
      return () =>
        h(UiSortChips, {
          fields: allFields,
          label,
          modelValue: model.value,
          "onUpdate:modelValue": (value: SortLevel[]) => {
            emitted.push(value);
            model.value = value;
          },
        });
    });
    return { w: mountAttached(Host, { global }), emitted };
  }
  const mountTwo = () =>
    mountLevels([
      { field: "name", desc: false },
      { field: "age", desc: true },
    ]);
  const orderMarks = (w: ReturnType<typeof mountTwo>["w"]) =>
    w.findAll(".ui-sortchips__chip").map((chip) => chip.text().replaceAll(/\s+/gu, " "));

  it("sort_levels_reorder_by_button", async () => {
    const { w, emitted } = mountTwo();
    expect(orderMarks(w)[0]).toContain("1. NAME");
    expect(orderMarks(w)[1]).toContain("2. AGE");
    // The first level has no "earlier", the last no "later".
    expect(w.find("[aria-label='Move NAME earlier']").exists()).toBe(false);
    expect(w.find("[aria-label='Move AGE later']").exists()).toBe(false);
    await w.find("[aria-label='Move NAME later']").trigger("click");
    await flushPromises();
    expect(emitted).toEqual([
      [
        { field: "age", desc: true },
        { field: "name", desc: false },
      ],
    ]);
    expect(orderMarks(w)[0]).toContain("1. AGE");
    expect(orderMarks(w)[1]).toContain("2. NAME");
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
  });

  it("keeps focus on the moved level: the same button, else the other move button", async () => {
    const { w } = mountTwo();
    const later = w.find<HTMLButtonElement>("[aria-label='Move NAME later']");
    later.element.focus();
    // A native button: Enter and Space press it, so the click is the keyboard path too.
    await later.trigger("click");
    await flushPromises();
    // NAME is now last: no "later" any more, so focus goes to its "earlier" button.
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move NAME earlier");
    await w.find("[aria-label='Move NAME earlier']").trigger("click");
    await flushPromises();
    // Back to first: no "earlier", so its "later" button.
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move NAME later");

    const { w: three } = mountLevels(
      [
        { field: "name", desc: false },
        { field: "age", desc: false },
        { field: "role", desc: false },
      ],
      ["name", "age", "role"],
    );
    await three.find("[aria-label='Move NAME later']").trigger("click");
    await flushPromises();
    // NAME is in the middle: the same "later" button keeps focus.
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Move NAME later");
    expect(three.find("[aria-label='Move NAME later']").attributes("type")).toBe("button");
  });
});

describe("UiRowActions", () => {
  const run = vi.fn();
  const actions = [
    { key: "edit", label: "Edit", tooltip: "Edit Alex", run },
    { key: "docs", label: "Docs", tooltip: "Docs for Alex", href: "https://example.com/" },
  ];

  it("shows inline buttons named by the tooltip, links open in a new tab, busy disables", async () => {
    const w = mountAttached(UiRowActions, { props: { actions }, global });
    const button = w.find("button");
    expect(button.attributes("aria-label")).toBe("Edit Alex");
    await button.trigger("click");
    expect(run).toHaveBeenCalledTimes(1);
    const link = w.find("a");
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toBe("noopener noreferrer");
    expect(link.attributes("aria-label")).toBe("Docs for Alex (opens in a new tab)");
    expect(link.find(".ui-sr").text()).toBe("(opens in a new tab)");
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
    const busy = mountAttached(UiRowActions, { props: { actions, busy: true }, global });
    expect(busy.find("button").attributes("disabled")).toBeDefined();
  });

  it("keeps the label as the name when the tooltip does not contain it, and describes by the tooltip", async () => {
    const send = { key: "send", label: "Send again", tooltip: "No e-mail address", run };
    const help = { key: "help", label: "Help", tooltip: "Read the guide", href: "/help" };
    const w = mountAttached(UiRowActions, { props: { actions: [send, help] }, global });
    for (const [selector, action] of [["button", send], ["a", help]] as const) {
      expect(w.find(selector).attributes("aria-label")).toBe(action.label);
      expect(w.find(selector).attributes("title")).toBe(action.tooltip);
    }
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
  });

  it("shows a destructive action, a link too, in the danger colour inline", () => {
    const w = mountAttached(
      UiRowActions,
      { props: { actions: [{ key: "del", label: "Delete", run }, { key: "gone", label: "Remove", href: "/remove", destructive: true }] }, global },
    );
    expect(w.find("button").classes()).not.toContain("ui-list__btn--danger");
    expect(w.find("a").classes()).toContain("ui-list__btn--danger");
  });

  it("keeps an in-app link in this tab, without the new-tab text", () => {
    const w = mountAttached(UiRowActions, { props: { actions: [{ key: "own", label: "Own", href: "/profile" }] }, global });
    const link = w.find("a");
    expect(link.attributes("target")).toBeUndefined();
    expect(link.attributes("rel")).toBeUndefined();
    expect(link.find(".ui-sr").exists()).toBe(false);
  });

  it("is a menu on a phone: Esc closes it and returns focus to the trigger", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    const w = mountAttached(UiRowActions, { props: { actions, menuLabel: "Row actions" }, global });
    await w.vm.$nextTick();
    const summary = w.find("summary");
    expect(summary.attributes("aria-label")).toBe("Row actions");
    const details = w.find("details").element;
    details.open = true;
    await w.find("details").trigger("keydown", { key: "Escape" });
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(summary.element);
    details.open = true;
    await w.find("button").trigger("click");
    expect(run).toHaveBeenCalledTimes(1);
    expect(details.open).toBe(false);
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiLazySection", () => {
  const slots = { default: "<p>Inside</p>" };

  it("renders at once without IntersectionObserver", () => {
    expect(mountAttached(UiLazySection, { slots, global }).text()).toBe("Inside");
  });

  it("holds the height hidden from assistive technology until it nears the viewport", async () => {
    let callback: IntersectionObserverCallback = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: IntersectionObserverCallback) {
          callback = cb;
        }
        observe(): void {}
        disconnect = disconnect;
      },
    );
    const w = mountAttached(UiLazySection, { props: { height: 100 }, slots, global });
    expect(w.text()).toBe("");
    expect(w.find(".ui-lazy").attributes("aria-hidden")).toBe("true");
    expect(w.find(".ui-lazy").attributes("style")).toContain("min-height: 100px");
    callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    await w.vm.$nextTick();
    expect(w.text()).toBe("Inside");
    expect(disconnect).toHaveBeenCalled();
  });
});

describe("v-model wiring", () => {
  it("works with a ref in a parent", async () => {
    const Parent = defineComponent({
      setup() {
        const layout = ref<"cards" | "table">("cards");
        return () => h("div", [h(UiLayoutToggle, { modelValue: layout.value, "onUpdate:modelValue": (v: "cards" | "table") => (layout.value = v) }), h("output", layout.value)]);
      },
    });
    const w = mountAttached(Parent, { global });
    await w.findAll("button")[1]?.trigger("click");
    expect(w.find("output").text()).toBe("table");
  });
});
