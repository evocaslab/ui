// Step 4 of the list engine: the phone layout (rows, folded toolbar, filters bottom sheet) and the keyboard
// shortcuts of UiListView (`/`, j/k with roving focus, Enter, x, Shift+click, Ctrl/Cmd+A, Escape layers, `?`).
// CSS is read from disk: Vitest's CSS handling returns empty for `?raw` (see AGENTS.md, component notes).
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListToolbar, UiListView, useList, type List, type ListDefinition } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
  city: string;
}

const rows: Row[] = Array.from({ length: 5 }, (_, i) => ({ id: String(i + 1), name: `Name ${String(i + 1)}`, city: `City ${String(i % 2)}` }));
const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
const phoneBlock = css.slice(css.indexOf("@media (max-width: 599.98px)"));

function definitionOf(id: string, extra: Partial<ListDefinition<Row>> = {}): ListDefinition<Row> {
  return defineList<Row>({
    id,
    rowId: (row) => row.id,
    columns: [
      { key: "name", label: "Name" },
      { key: "city", label: "City" },
    ],
    filters: [{ key: "city", label: "City", kind: "multi", options: [{ value: "City 0", label: "City 0" }, { value: "City 1", label: "City 1" }] }],
    bulkActions: [{ key: "archive", label: "Archive", run: () => undefined }],
    rowActions: [{ key: "edit", label: "Edit", run: () => undefined }],
    table: { actionsMenu: true },
    ...extra,
  });
}

const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

interface Setup {
  wrapper: VueWrapper;
  list: List<Row>;
  opened: Row[];
}

/** `phone`: the (max-width: 599.98px) query matches; min-width queries (the View menu's 820 px) match on a wide screen. */
async function setup(options: { phone?: boolean; definition?: ListDefinition<Row> } = {}): Promise<Setup> {
  const phone = options.phone === true;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width") ? phone : !phone,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  const opened: Row[] = [];
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(options.definition ?? definitionOf("people"), { rows: ref(rows), total: ref(rows.length), error: ref<unknown>(null) }, { onOpen: (row) => opened.push(row) });
      return () => h("main", [h(Toolbar, { list }), h(View, { list, label: "People" })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, opened };
}

function root(wrapper: VueWrapper): HTMLElement {
  return wrapper.get<HTMLElement>(".ui-list").element;
}

async function press(target: Element, key: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  await flushPromises();
  return event;
}

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("phone layout", () => {
  it("shows a table list as rows under 600 px by default", async () => {
    const { wrapper } = await setup({ phone: true });
    expect(root(wrapper).dataset.layout).toBe("rows");
    expect(wrapper.find("table").exists()).toBe(false);
    expect(wrapper.findAll("li.ui-list__line")).toHaveLength(rows.length);
  });

  it("puts several row actions into one menu in a narrow box, and keeps a single one as a button", async () => {
    const edit = { key: "edit", label: "Edit", run: () => undefined };
    const several = await setup({ phone: true, definition: definitionOf("several", { table: {}, rowActions: [edit, { ...edit, key: "copy", label: "Copy" }] }) });
    expect(several.wrapper.findAll(".ui-list__line-actions .ui-rowactions")).toHaveLength(rows.length);
    expect(several.wrapper.find(".ui-list__line-actions > .ui-list__btn--quiet").exists()).toBe(false);
    cleanup();
    const single = await setup({ phone: true, definition: definitionOf("single", { table: {} }) });
    expect(single.wrapper.findAll(".ui-list__line-actions > .ui-list__btn--quiet")).toHaveLength(rows.length);
  });

  it("keeps the table on a wide screen, and on a phone with phoneCards: false", async () => {
    const wide = await setup();
    expect(root(wide.wrapper).dataset.layout).toBe("table");
    expect(wide.wrapper.find("table").exists()).toBe(true);
    cleanup();
    const kept = await setup({ phone: true, definition: definitionOf("kept", { phoneCards: false }) });
    expect(root(kept.wrapper).dataset.layout).toBe("table");
    expect(kept.wrapper.find("table").exists()).toBe(true);
  });

  it("wraps a plain table in its own sideways scroll box, so a wide table never widens the page", async () => {
    const { wrapper } = await setup({ phone: true, definition: definitionOf("wide", { phoneCards: false }) });
    expect(wrapper.get("table").element.parentElement?.classList.contains("ui-list__hscroll")).toBe(true);
    const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
    // Positioned: the screen-reader-only header spans (absolute) stay inside the box instead of widening the page.
    expect(css).toContain(".ui-list__hscroll { position: relative; max-width: 100%; overflow-x: auto; }");
  });

  it("folds the toolbar to search, Filters (n) and More; More unfolds the rest", async () => {
    const { wrapper, list } = await setup({ phone: true });
    list.setFilter("city", ["City 0"]);
    await flushPromises();
    const toolbar = wrapper.get(".ui-toolbar");
    expect(toolbar.attributes("data-more")).toBe("closed");
    expect(wrapper.find("input[type=search]").exists()).toBe(true);
    expect(wrapper.get("[data-testid=filters-button]").text()).toContain("1");
    const more = wrapper.get("[data-toolbar-more]");
    expect(more.attributes("aria-expanded")).toBe("false");
    await more.trigger("click");
    expect(toolbar.attributes("data-more")).toBe("open");
    expect(more.attributes("aria-expanded")).toBe("true");
    // The fold itself is CSS: under 600 px the extras and chips hide while closed; the More button shows only there.
    expect(phoneBlock).toContain('.ui-toolbar[data-more="closed"] .ui-toolbar__extra, .ui-toolbar[data-more="closed"] .ui-list__chips { display: none; }');
    expect(css).toMatch(/^\.ui-toolbar__more, \.ui-filters__close \{ display: none; \}/mu);
    expect(css).toMatch(/^\.ui-toolbar__extra \{ display: contents; \}/mu);
  });

  it("opens the filters as a bottom sheet that Close, Escape and the backdrop close, focus back on Filters", async () => {
    const { wrapper, list } = await setup({ phone: true });
    expect(phoneBlock).toMatch(/\.ui-filters__pop > \.ui-filters__panel \{ position: fixed; inset: auto 0 0;[^}]*max-height: 80vh; overflow: auto;/u);
    expect(phoneBlock).toContain(".ui-filters__pop[open]::after { content: \"\"; position: fixed; inset: 0;");
    const pop = wrapper.get<HTMLDetailsElement>("[data-testid=filters-pop]").element;
    const summary = wrapper.get<HTMLElement>("[data-testid=filters-button]").element;

    pop.open = true;
    await wrapper.get("[data-testid=filters-close]").trigger("click");
    expect(pop.open).toBe(false);
    expect(document.activeElement).toBe(summary);

    list.selection.toggle("1");
    pop.open = true;
    const escape = await press(wrapper.get("[data-testid=filters-pop] input").element, "Escape");
    expect(pop.open).toBe(false);
    expect(escape.defaultPrevented).toBe(true);
    expect(list.selection.isSelected("1")).toBe(true);

    pop.open = true;
    pop.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(pop.open).toBe(false);
  });

  it("shows a destructive card action in the danger colour, and keeps card actions as buttons even with actionsMenu", async () => {
    const definition = definitionOf("danger", {
      rowActions: [
        { key: "edit", label: "Edit", run: () => undefined },
        { key: "delete", label: "Delete", destructive: true, run: () => undefined },
      ],
    });
    const { wrapper, list } = await setup({ phone: true, definition });
    list.prefs.view = "cards";
    await flushPromises();
    const card = wrapper.get("li.ui-list__card");
    expect(card.find("details").exists()).toBe(false);
    const buttons = card.findAll("button.ui-list__btn");
    expect(buttons.find((b) => b.text() === "Delete")?.classes()).toContain("ui-list__btn--danger");
    expect(buttons.find((b) => b.text() === "Edit")?.classes()).not.toContain("ui-list__btn--danger");
  });

  it("passes axe as rows with the toolbar folded and with the sheet open", async () => {
    const { wrapper } = await setup({ phone: true });
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    wrapper.get<HTMLDetailsElement>("[data-testid=filters-pop]").element.open = true;
    await wrapper.get("[data-toolbar-more]").trigger("click");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("list shortcuts", () => {
  it("/ focuses this list's search box", async () => {
    const { wrapper } = await setup();
    const event = await press(root(wrapper), "/");
    expect(document.activeElement).toBe(wrapper.get("input[data-list-search=people]").element);
    expect(event.defaultPrevented).toBe(true);
  });

  it("j and k move the real focus from row to row (roving focus, rows out of the Tab order)", async () => {
    const { wrapper, list } = await setup();
    root(wrapper).focus();
    await press(root(wrapper), "j");
    const rowsEls = wrapper.findAll<HTMLElement>("tr.ui-list__row");
    expect(rowsEls.every((row) => row.attributes("tabindex") === "-1")).toBe(true);
    expect(document.activeElement).toBe(rowsEls[0]?.element);
    await press(document.activeElement ?? root(wrapper), "j");
    expect(list.focusIndex.value).toBe(1);
    expect(document.activeElement).toBe(rowsEls[1]?.element);
    await press(document.activeElement ?? root(wrapper), "k");
    expect(document.activeElement).toBe(rowsEls[0]?.element);
    expect(css).toMatch(/\.ui-list__row:focus-visible \{ outline: var\(--focus-ring, 2px solid currentColor\); outline-offset: calc\(var\(--focus-offset, 2px\) \* -1\);/u);
  });

  it("Enter opens the focused row and x selects it", async () => {
    const { wrapper, list, opened } = await setup();
    root(wrapper).focus();
    await press(root(wrapper), "j");
    await press(document.activeElement ?? root(wrapper), "Enter");
    expect(opened.map((row) => row.id)).toEqual(["1"]);
    await press(document.activeElement ?? root(wrapper), "x");
    expect(list.selection.isSelected("1")).toBe(true);
  });

  it("Shift+click on a row checkbox selects the range from the last one", async () => {
    const { wrapper, list } = await setup();
    const boxes = wrapper.findAll("tbody input[type=checkbox]");
    await boxes[0]?.trigger("click");
    await boxes[3]?.trigger("click", { shiftKey: true });
    expect(["1", "2", "3", "4"].every((id) => list.selection.isSelected(id))).toBe(true);
    expect(list.selection.isSelected("5")).toBe(false);
  });

  it("Ctrl+A and Cmd+A select the page in a list with bulk actions, and not without them", async () => {
    const { wrapper, list } = await setup();
    const ctrl = await press(root(wrapper), "a", { ctrlKey: true });
    expect(ctrl.defaultPrevented).toBe(true);
    expect(rows.every((row) => list.selection.isSelected(row.id))).toBe(true);
    list.selection.clear();
    await press(root(wrapper), "A", { metaKey: true });
    expect(rows.every((row) => list.selection.isSelected(row.id))).toBe(true);
    cleanup();
    const plain = await setup({ definition: definitionOf("plain", { bulkActions: [] }) });
    const event = await press(root(plain.wrapper), "a", { ctrlKey: true });
    expect(event.defaultPrevented).toBe(false); // the browser's own select-all
    expect(plain.list.selection.any.value).toBe(false);
  });

  it("Escape in layers: an open row menu closes first, then the selection clears", async () => {
    const { wrapper, list } = await setup();
    list.selection.toggle("2");
    await flushPromises();
    const menu = wrapper.get<HTMLDetailsElement>("details.ui-rowactions").element;
    menu.open = true;
    const inside = menu.querySelector("button") ?? menu;
    await press(inside, "Escape");
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(menu.querySelector("summary"));
    expect(list.selection.isSelected("2")).toBe(true);
    await press(document.activeElement ?? root(wrapper), "Escape");
    expect(list.selection.any.value).toBe(false);
  });

  it("? opens the shortcut list as a labelled dialog; Escape closes it and focus returns", async () => {
    const { wrapper, list } = await setup();
    root(wrapper).focus();
    await press(root(wrapper), "?");
    expect(list.helpOpen.value).toBe(true);
    const dialog = wrapper.get<HTMLElement>("[data-list-shortcuts]");
    expect(dialog.attributes("role")).toBe("dialog");
    const title = document.getElementById(dialog.attributes("aria-labelledby") ?? "");
    expect(title?.textContent).toBe("Keyboard shortcuts");
    expect(document.activeElement).toBe(dialog.element);
    expect(dialog.findAll("dt").map((term) => term.text())).toEqual(["/", "J K", "Enter", "X", "Shift Click", "Ctrl A", "Esc", "?"]);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await press(dialog.element, "j"); // keys inside the dialog do not reach the rows behind it
    expect(list.focusIndex.value).toBe(-1);
    await press(dialog.element, "Escape");
    expect(wrapper.find("[data-list-shortcuts]").exists()).toBe(false);
    expect(document.activeElement).toBe(root(wrapper));
  });

  it("the shortcut list is modal: Tab and Shift+Tab keep focus inside it", async () => {
    const { wrapper } = await setup();
    await press(root(wrapper), "?");
    const dialog = wrapper.get<HTMLElement>("[data-list-shortcuts]");
    expect(dialog.attributes("aria-modal")).toBe("true");
    const close = wrapper.get<HTMLElement>("[data-list-shortcuts-close]").element;
    const tab = await press(dialog.element, "Tab");
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(close);
    const back = await press(close, "Tab", { shiftKey: true });
    expect(back.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(close);
  });

  it("the shortcut list's Close button closes it", async () => {
    const { wrapper } = await setup();
    await press(root(wrapper), "?");
    await wrapper.get("[data-list-shortcuts-close]").trigger("click");
    expect(wrapper.find("[data-list-shortcuts]").exists()).toBe(false);
  });

  it("fires no shortcut while typing in a field", async () => {
    const { wrapper, list } = await setup();
    const field = document.createElement("input");
    root(wrapper).append(field);
    for (const key of ["j", "x", "/", "?", "Enter"]) await press(field, key);
    await press(field, "a", { ctrlKey: true });
    expect(list.focusIndex.value).toBe(-1);
    expect(list.selection.any.value).toBe(false);
    expect(list.helpOpen.value).toBe(false);
    expect(document.activeElement).not.toBe(wrapper.get("input[data-list-search]").element);
  });

  it("does nothing with shortcuts: false", async () => {
    const { wrapper, list } = await setup({ definition: definitionOf("quiet", { shortcuts: false }) });
    for (const key of ["j", "x", "?"]) await press(root(wrapper), key);
    const all = await press(root(wrapper), "a", { ctrlKey: true });
    expect(all.defaultPrevented).toBe(false);
    expect(list.focusIndex.value).toBe(-1);
    expect(list.selection.any.value).toBe(false);
    expect(list.helpOpen.value).toBe(false);
  });
});
