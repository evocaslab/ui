// Table features of the list engine (definition.table), the paging component and their prefs. Synthetic data.
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiDataTable, UiListPaging, UiListView, UiRelativeTime, UiViewMenu, useList, useListPrefs, type List, type ListDefinition } from "../src";
import { createConfirm, type Confirm } from "../src/shell/confirm";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
  city: string;
  note: string;
}

const make = (count: number): Row[] => Array.from({ length: count }, (_, i) => ({ id: String(i + 1), name: `Name ${String(i + 1)}`, city: `City ${String(i % 7)}`, note: `Note ${String(i)}` }));
const remove = vi.fn<(row: Row) => void>();
const edit = vi.fn<(row: Row) => void>();

function tableList(id: string, extra: Partial<ListDefinition<Row>> = {}): ListDefinition<Row> {
  return defineList<Row>({
    id,
    rowId: (row) => row.id,
    columns: [
      { key: "name", label: "Name", pinned: true },
      { key: "city", label: "City" },
      { key: "note", label: "Note", stick: "end" },
    ],
    rowActions: [
      { key: "edit", label: "Edit", run: edit },
      { key: "delete", label: "Delete", destructive: true, run: remove },
    ],
    table: { sticky: true, resize: true, rowHeights: true, actionsMenu: true },
    pageSize: 10,
    pageSizes: [10, 25, 50],
    loadMore: true,
    ...extra,
  });
}

const View: Component = UiListView;
const Table: Component = UiDataTable;
const Menu: Component = UiViewMenu;
const Paging: Component = UiListPaging;

afterEach(() => {
  cleanup();
  remove.mockReset();
  edit.mockReset();
});

interface Setup {
  wrapper: VueWrapper;
  list: List<Row>;
  confirm: Confirm;
}

async function setup(definition: ListDefinition<Row>, rows: Row[] = make(3), options: { expand?: boolean; total?: number } = {}): Promise<Setup> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  const confirm = createConfirm();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(rows), total: ref(options.total ?? rows.length), error: ref<unknown>(null) });
      const slots = options.expand === true ? { expand: ({ row }: { row: Row }) => h("p", { class: "details" }, `About ${row.name}`) } : {};
      return () => h("div", [h(Menu, { list }), h(View, { list, label: "People", confirm }, slots), h(Paging, { list })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, confirm };
}

describe("table prefs", () => {
  it("drop unknown pins, row heights, page sizes and paging modes on load", () => {
    const definition = tableList("test.table.prefs");
    localStorage.setItem(
      "ui.list.prefs.v1.test.table.prefs",
      JSON.stringify({ pins: { city: "start", gone: "start", note: "sideways" }, rowHeight: "huge", pageSize: 33, paging: "more" }),
    );
    const prefs = useListPrefs(definition);
    expect(prefs.pins).toEqual({ city: "start" });
    expect(prefs.rowHeight).toBe("normal");
    expect(prefs.pageSize).toBeNull();
    expect(prefs.paging).toBe("more");
    localStorage.setItem("ui.list.prefs.v1.test.table.prefs", JSON.stringify({ pageSize: 25, rowHeight: "relaxed" }));
    expect(useListPrefs(definition).pageSize).toBe(25);
    expect(useListPrefs(definition).rowHeight).toBe("relaxed");
    // Without definition.loadMore a stored "more" falls back to pages.
    localStorage.setItem("ui.list.prefs.v1.test.table.plain", JSON.stringify({ paging: "more" }));
    expect(useListPrefs(tableList("test.table.plain", { loadMore: false })).paging).toBe("pages");
    localStorage.clear();
  });
});

describe("sticky header and pinned columns", () => {
  it("wraps the table in a labelled, focusable scroll box and sticks the first column and the actions", async () => {
    localStorage.clear();
    const { wrapper } = await setup(tableList("test.table.sticky"));
    const box = wrapper.get(".ui-list__scroll");
    expect(box.attributes("role")).toBe("region");
    expect(box.attributes("aria-label")).toBe("People");
    expect(box.attributes("tabindex")).toBe("0");
    const heads = wrapper.findAll("thead th");
    expect(heads.map((th) => th.attributes("data-stick") ?? "")).toEqual(["start", "", "end", "end"]);
    expect(heads[0]?.attributes("style")).toContain("inset-inline-start: var(--ui-pin-s0, 0px)");
    expect(heads[3]?.attributes("style")).toContain("inset-inline-end: var(--ui-pin-e0, 0px)");
    expect(heads[2]?.attributes("style")).toContain("inset-inline-end: var(--ui-pin-e1, 0px)");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("the pin choice in the column chooser moves a column to the start and is remembered", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.pin"));
    const pins = wrapper.findAll("[data-column-pin]");
    expect(pins.map((select) => select.attributes("aria-label"))).toEqual(["Pin City", "Pin Note"]);
    await pins[1]?.setValue("start");
    expect(list.visibleColumns.value.map((column) => column.key)).toEqual(["name", "note", "city"]);
    expect(wrapper.findAll("thead th").map((th) => th.attributes("data-stick") ?? "")).toEqual(["start", "start", "", "end"]);
    await flushPromises();
    expect(JSON.parse(localStorage.getItem("ui.list.prefs.v1.test.table.pin") ?? "{}").pins).toEqual({ note: "start" });
  });

  it("is off by default: no scroll box, no pins, no pin choice", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.plain", { table: {} }));
    expect(wrapper.find(".ui-list__scroll").exists()).toBe(false);
    expect(wrapper.findAll("[data-stick]")).toHaveLength(0);
    expect(wrapper.find("[data-column-pin]").exists()).toBe(false);
    expect(list.pinOf("note")).toBe("none");
  });

  it("the stylesheet makes headers and stuck cells sticky on an opaque background", () => {
    const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
    expect(css).toMatch(/\.ui-list__scroll thead th \{ position: sticky; top: 0;[^}]*background: var\(--ui-surface, Canvas\);/);
    expect(css).toMatch(/\.ui-list__scroll \[data-stick\] \{ position: sticky;[^}]*background: var\(--ui-surface, Canvas\);/);
    expect(css).toMatch(/\.ui-list__resize \{[^}]*min-height: 44px;/);
    expect(css).toMatch(/@media \(pointer: coarse\)[\s\S]*--ui-list-control-h:\s*2\.75rem;/);
    expect(css).toMatch(/@media \(pointer: coarse\)[\s\S]*\.ui-list__resize\s*\{\s*width:\s*44px;/);
  });
});

describe("row heights", () => {
  it("the row height select sets data-row-height and is remembered; compact cells carry the full text as a title", async () => {
    localStorage.clear();
    const { wrapper } = await setup(tableList("test.table.height"));
    const select = wrapper.get("select[data-row-height]");
    expect(select.attributes("aria-label")).toBe("Row height");
    expect(wrapper.get(".ui-list").attributes("data-row-height")).toBeUndefined();
    await select.setValue("compact");
    expect(wrapper.get(".ui-list").attributes("data-row-height")).toBe("compact");
    expect(wrapper.find("tbody td[title='City 0']").exists()).toBe(true);
    await select.setValue("relaxed");
    expect(wrapper.get(".ui-list").attributes("data-row-height")).toBe("relaxed");
    await flushPromises();
    expect(JSON.parse(localStorage.getItem("ui.list.prefs.v1.test.table.height") ?? "{}").rowHeight).toBe("relaxed");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("column resize", () => {
  it("the handle is a focusable separator: arrows change the width, Home and End go to the limits, Delete back to auto", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.resize"));
    const handle = wrapper.findAll("[data-resize]")[1];
    expect(handle?.attributes("role")).toBe("separator");
    expect(handle?.attributes("tabindex")).toBe("0");
    expect(handle?.attributes("aria-label")).toBe("Resize City");
    expect(handle?.attributes("aria-valuemin")).toBe("60");
    expect(handle?.attributes("aria-valuemax")).toBe("600");
    (handle?.element as HTMLElement).focus();
    await handle?.trigger("keydown", { key: "End" });
    expect(list.prefs.widths.city).toBe(600);
    await handle?.trigger("keydown", { key: "ArrowLeft" });
    expect(list.prefs.widths.city).toBe(590);
    await handle?.trigger("keydown", { key: "ArrowLeft", shiftKey: true });
    expect(list.prefs.widths.city).toBe(540);
    await handle?.trigger("keydown", { key: "ArrowRight" });
    expect(list.prefs.widths.city).toBe(550);
    expect(handle?.attributes("aria-valuenow")).toBe("550");
    await handle?.trigger("keydown", { key: "Home" });
    expect(list.prefs.widths.city).toBe(60);
    await handle?.trigger("keydown", { key: "Delete" });
    expect(list.prefs.widths.city).toBeUndefined();
    expect(document.activeElement).toBe(handle?.element);
  });

  it("dragging the handle sets the width on release", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.drag"));
    const handle = wrapper.findAll("[data-resize]")[1]?.element as HTMLElement;
    handle.setPointerCapture = vi.fn<(id: number) => void>();
    handle.dispatchEvent(new MouseEvent("pointerdown", { clientX: 100, bubbles: true }));
    handle.dispatchEvent(new MouseEvent("pointermove", { clientX: 180 }));
    await flushPromises();
    expect(wrapper.findAll("thead th")[1]?.attributes("style")).toContain("width: 140px");
    handle.dispatchEvent(new MouseEvent("pointerup", { clientX: 180 }));
    expect(list.prefs.widths.city).toBe(140);
  });

  it("tapping the handle opens narrow/auto/widen buttons and Escape returns focus", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.resizetap"));
    const handle = wrapper.findAll("[data-resize]")[1];
    expect(wrapper.find("[data-resize-controls]").exists()).toBe(false);
    await handle?.trigger("click");
    expect(wrapper.find("[data-resize-controls]").exists()).toBe(true);
    await wrapper.get("[data-resize-widen]").trigger("click");
    expect(list.prefs.widths.city).toBe(100);
    await wrapper.get("[data-resize-narrow]").trigger("click");
    expect(list.prefs.widths.city).toBe(60);
    await wrapper.get("[data-resize-reset]").trigger("click");
    expect(list.prefs.widths.city).toBeUndefined();
    await wrapper.get("[data-resize-widen]").trigger("keydown", { key: "Escape" });
    expect(wrapper.find("[data-resize-controls]").exists()).toBe(false);
    expect(document.activeElement).toBe(handle?.element);
  });

  it("Enter on a focused row emits rowClick and open", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.enter"), make(2));
    const root = wrapper.get(".ui-list");
    await root.trigger("keydown", { key: "j" });
    expect(list.focusedId.value).toBe("1");
    await root.trigger("keydown", { key: "Enter" });
    const view = wrapper.findComponent(UiListView);
    expect(view.emitted("rowClick")?.[0]?.[0]).toMatchObject({ id: "1" });
    expect(view.emitted("open")?.[0]?.[0]).toMatchObject({ id: "1" });
  });

  it("a relative time inside table rows is not a Tab stop in every row", async () => {
    localStorage.clear();
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    const definition = tableList("test.table.time", { table: {} });
    let list!: List<Row>;
    const Host = defineComponent({
      setup() {
        list = useList(definition, { rows: ref(make(3)), total: ref(3), error: ref<unknown>(null) });
        return () =>
          h(View, { list, label: "People" }, {
            "cell-note": () => h(UiRelativeTime, { value: "2026-11-02T12:00:00Z", locale: "en-GB" }),
          });
      },
    });
    const wrapper = mountAttached(Host, { global: { plugins: [router] } });
    await flushPromises();
    const times = wrapper.findAll<HTMLElement>("tbody tr.ui-list__row time.ui-time");
    expect(times).toHaveLength(3);
    expect(times.filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
    expect(times.filter((node) => node.element.tabIndex === -1)).toHaveLength(2);

    list.prefs.view = "rows";
    await flushPromises();
    const inRows = wrapper.findAll<HTMLElement>("li.ui-list__line time.ui-time");
    expect(inRows).toHaveLength(3);
    expect(inRows.filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
  });

  it("a relative time inside UiDataTable rows shares one roving Tab stop", async () => {
    const columns = [
      { key: "name", label: "Name" },
      { key: "note", label: "Note" },
    ];
    const rows = make(3);
    const Host = defineComponent({
      setup() {
        return () =>
          h(
            Table,
            { columns, rows, rowKey: (row: Row) => row.id, caption: "People" },
            { "cell-note": () => h(UiRelativeTime, { value: "2026-11-02T12:00:00Z", locale: "en-GB" }) },
          );
      },
    });
    const wrapper = mountAttached(Host);
    await flushPromises();
    const times = wrapper.findAll<HTMLElement>(".ui-datatable tbody tr time.ui-time");
    expect(times).toHaveLength(3);
    expect(times.filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
    expect(times.filter((node) => node.element.tabIndex === -1)).toHaveLength(2);
    // ArrowRight moves the roving stop to the next row's relative time.
    times[0]?.element.focus();
    await times[0]?.trigger("keydown", { key: "ArrowRight" });
    expect(document.activeElement).toBe(times[1]?.element);
    expect(times.filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
    expect(times[1]?.element.tabIndex).toBe(0);
  });
});

describe("row expand", () => {
  it("a details button per row opens the expand slot in a row under it, named and wired with aria-controls", async () => {
    localStorage.clear();
    const { wrapper } = await setup(tableList("test.table.expand"), make(2), { expand: true });
    const button = wrapper.findAll("[data-expand]")[0];
    expect(button?.attributes("aria-expanded")).toBe("false");
    expect(button?.attributes("aria-label")).toBe("Show details: Name 1");
    (button?.element as HTMLElement).focus();
    await button?.trigger("click");
    expect(button?.attributes("aria-expanded")).toBe("true");
    expect(button?.attributes("aria-label")).toBe("Hide details: Name 1");
    const detail = wrapper.get(".ui-list__detail");
    expect(detail.attributes("id")).toBe(button?.attributes("aria-controls"));
    expect(detail.text()).toBe("About Name 1");
    expect(detail.get("td").attributes("colspan")).toBe("5");
    expect(document.activeElement).toBe(button?.element);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await button?.trigger("click");
    expect(wrapper.find(".ui-list__detail").exists()).toBe(false);
  });
});

describe("row actions menu", () => {
  it("one menu per row named with the row; the destructive action is last, set apart and confirmed", async () => {
    localStorage.clear();
    const { wrapper, confirm } = await setup(tableList("test.table.menu"), make(1));
    const menu = wrapper.get("details.ui-rowactions");
    expect(menu.get("summary").attributes("aria-label")).toBe("Actions: Name 1");
    const items = menu.findAll("button");
    expect(items.map((item) => item.text())).toEqual(["Edit", "Delete"]);
    expect(menu.find("hr.ui-rowactions__sep").exists()).toBe(true);
    expect(items[1]?.classes()).toContain("ui-list__btn--danger");
    expect(items[1]?.attributes("aria-label")).toBe("Delete: Name 1");

    await items[0]?.trigger("click");
    expect(edit).toHaveBeenCalledTimes(1);
    expect(confirm.state.open).toBe(false);

    await items[1]?.trigger("click");
    expect(confirm.state.open).toBe(true);
    expect(confirm.state.request).toMatchObject({ title: "Delete: Name 1?", target: "Name 1", confirmLabel: "Delete", destructive: true });
    confirm.answer(false);
    await flushPromises();
    expect(remove).not.toHaveBeenCalled();

    await items[1]?.trigger("click");
    confirm.answer(true);
    await flushPromises();
    expect(remove).toHaveBeenCalledTimes(1);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("Escape closes the menu and puts focus back on its button", async () => {
    localStorage.clear();
    const { wrapper } = await setup(tableList("test.table.menuesc"), make(1));
    const menu = wrapper.get("details.ui-rowactions");
    (menu.element as HTMLDetailsElement).open = true;
    const item = menu.findAll("button")[0];
    (item?.element as HTMLElement).focus();
    await item?.trigger("keydown", { key: "Escape" });
    expect((menu.element as HTMLDetailsElement).open).toBe(false);
    expect(document.activeElement).toBe(menu.get("summary").element);
  });

  it("inline actions ask only when the action sets confirm", async () => {
    localStorage.clear();
    const definition = tableList("test.table.inline", {
      table: {},
      rowActions: [
        { key: "delete", label: "Delete", destructive: true, run: remove },
        { key: "archive", label: "Archive", confirm: "Archive this person?", run: edit },
      ],
    });
    const { wrapper, confirm } = await setup(definition, make(1));
    const buttons = wrapper.findAll("tbody .ui-list__btn");
    await buttons[0]?.trigger("click");
    expect(remove).toHaveBeenCalledTimes(1);
    await buttons[1]?.trigger("click");
    expect(confirm.state.request.title).toBe("Archive this person?");
    confirm.answer(true);
    await flushPromises();
    expect(edit).toHaveBeenCalledTimes(1);
  });

  it("row controls share one roving Tab stop with Left/Right/Home/End and keep j/k/x/Enter", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.roving", { bulkActions: [{ key: "archive", label: "Archive", run: () => undefined }] }), make(3), { expand: true });
    const controls = () => wrapper.findAll<HTMLElement>("tbody tr.ui-list__row input[type=checkbox], tbody tr.ui-list__row [data-expand], tbody tr.ui-list__row summary");
    expect(controls()).toHaveLength(9);
    expect(controls().filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
    expect(controls()[0]?.element.tabIndex).toBe(0);

    controls()[0]?.element.focus();
    await controls()[0]?.trigger("keydown", { key: "ArrowRight" });
    expect(document.activeElement).toBe(controls()[1]?.element);
    expect(controls().filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
    expect(controls()[1]?.element.tabIndex).toBe(0);

    await controls()[1]?.trigger("keydown", { key: "End" });
    expect(document.activeElement).toBe(controls()[8]?.element);
    expect(controls()[8]?.element.tabIndex).toBe(0);

    await controls()[8]?.trigger("keydown", { key: "ArrowLeft" });
    expect(document.activeElement).toBe(controls()[7]?.element);

    await controls()[7]?.trigger("keydown", { key: "Home" });
    expect(document.activeElement).toBe(controls()[0]?.element);

    // An open row actions menu keeps its own items untouched by roving tabindex.
    const menu = wrapper.get<HTMLDetailsElement>("details.ui-rowactions").element;
    menu.open = true;
    await flushPromises();
    const menuButtons = [...menu.querySelectorAll<HTMLElement>("button")];
    expect(menuButtons.every((button) => button.tabIndex >= 0)).toBe(true);
    menu.open = false;

    // j/k/x still move between and select rows.
    const rootEl = wrapper.get<HTMLElement>(".ui-list");
    rootEl.element.focus();
    await rootEl.trigger("keydown", { key: "j" });
    expect(list.focusIndex.value).toBe(0);
    await rootEl.trigger("keydown", { key: "j" });
    expect(list.focusIndex.value).toBe(1);
    // The focused row's first control is the Tab stop, so Tab goes into this row.
    await flushPromises();
    expect(controls()[3]?.element.tabIndex).toBe(0);
    expect(controls().filter((node) => node.element.tabIndex === 0)).toHaveLength(1);
    await rootEl.trigger("keydown", { key: "x" });
    expect(list.selection.isSelected("2")).toBe(true);
    await rootEl.trigger("keydown", { key: "k" });
    expect(list.focusIndex.value).toBe(0);
  });
});

describe("virtual rows", () => {
  it("above virtualAbove only the rows in view render, with the row count and indexes for assistive tech", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.virtual", { pageSize: 1000 }), make(1000));
    const rendered = wrapper.findAll("tbody tr.ui-list__row");
    expect(rendered.length).toBeLessThan(60);
    expect(wrapper.get("table").attributes("aria-rowcount")).toBe("1001");
    expect(rendered[0]?.attributes("aria-rowindex")).toBe("2");
    expect(wrapper.find(".ui-list__spacer").attributes("aria-hidden")).toBe("true");
    const box = wrapper.get(".ui-list__scroll").element as HTMLElement;
    box.scrollTop = 20_000;
    await wrapper.get(".ui-list__scroll").trigger("scroll");
    const after = wrapper.findAll("tbody tr.ui-list__row");
    expect(after[0]?.attributes("aria-rowindex")).toBe(String(500 - 10 + 2));
    expect(after.length).toBeLessThan(60);
    // j moves focus to a row out of view: the box scrolls to it.
    list.focusIndex.value = 900;
    await flushPromises();
    expect(box.scrollTop).toBeGreaterThan(30_000);
  });

  it("settles when the rows one window shows are much taller than the rows of the next", async () => {
    localStorage.clear();
    // jsdom has no layout: rows 1-45 are 20 px and the rest 200 px, so an estimate from the rendered rows alone flips
    // between two windows forever.
    const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      const at = this.getAttribute("aria-rowindex");
      if (at === null) return 0;
      return Number(at) - 1 <= 45 ? 20 : 200;
    });
    try {
      const { wrapper } = await setup(tableList("test.table.uneven", { pageSize: 1000 }), make(1000));
      const box = wrapper.get(".ui-list__scroll").element as HTMLElement;
      box.scrollTop = 2000;
      await wrapper.get(".ui-list__scroll").trigger("scroll");
      await flushPromises();
      expect(wrapper.findAll("tbody tr.ui-list__row").length).toBeLessThan(80);
    } finally {
      height.mockRestore();
    }
  });

  it("stays off at or below the threshold and when it is 0", async () => {
    localStorage.clear();
    // Small numbers keep the mount cheap (B-261126-list-table-virtual-off-flaky): a virtual window in a test is
    // 600 px / 40 px + 10 overscan = 25 rows, so 40 rows all rendering proves the window is off.
    const atThreshold = await setup(tableList("test.table.small", { pageSize: 40, table: { sticky: true, virtualAbove: 40 } }), make(40));
    expect(atThreshold.wrapper.findAll("tbody tr.ui-list__row")).toHaveLength(40);
    cleanup();
    const off = await setup(tableList("test.table.off", { pageSize: 41, table: { sticky: true, virtualAbove: 0 } }), make(41));
    expect(off.wrapper.findAll("tbody tr.ui-list__row")).toHaveLength(41);
    cleanup();
    // Control: one row above the same threshold the window is on, so the two checks above can fail.
    const above = await setup(tableList("test.table.above", { pageSize: 41, table: { sticky: true, virtualAbove: 40 } }), make(41));
    expect(above.wrapper.findAll("tbody tr.ui-list__row").length).toBeLessThan(41);
  });
});

describe("UiListPaging", () => {
  it("pages mode: the size choice is remembered per list and goes back to page 1", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.pages"), make(10), { total: 120 });
    list.query.page = 3;
    await flushPromises();
    expect(list.range.value).toEqual({ offset: 20, limit: 10 });
    await wrapper.get(".ui-pager__size select").setValue("25");
    await flushPromises();
    expect(list.pageSize.value).toBe(25);
    expect(list.query.page).toBe(1);
    expect(list.pages.value).toBe(5);
    expect(JSON.parse(localStorage.getItem("ui.list.prefs.v1.test.table.pages") ?? "{}").pageSize).toBe(25);
    expect((await axe.run(wrapper.get("[data-testid=list-paging]").element, axeOptions)).violations).toEqual([]);
  });

  it("pages mode: a click on another page number shows that page", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.click"), make(10), { total: 30 });
    await wrapper.get('[data-testid=list-paging] [aria-label="Page 3"]').trigger("click");
    await flushPromises();
    expect(list.query.page).toBe(3);
    expect(list.range.value).toEqual({ offset: 20, limit: 10 });
    expect(wrapper.get("[data-testid=list-paging] [aria-current=page]").text()).toBe("3");
  });

  it("load more mode: the button grows the range, the count is announced, the mode is remembered", async () => {
    localStorage.clear();
    const { wrapper, list } = await setup(tableList("test.table.more"), make(10), { total: 25 });
    const modes = wrapper.findAll(".ui-paging__mode button");
    expect(modes.map((button) => button.attributes("aria-pressed"))).toEqual(["true", "false"]);
    await modes[1]?.trigger("click");
    expect(list.prefs.paging).toBe("more");
    const shown = wrapper.get(".ui-paging__shown");
    expect(shown.attributes("aria-live")).toBe("polite");
    expect(shown.text()).toBe("10 of 25 rows shown");
    const button = wrapper.get("[data-load-more]");
    (button.element as HTMLElement).focus();
    await button.trigger("click");
    expect(list.range.value).toEqual({ offset: 0, limit: 20 });
    expect(document.activeElement).toBe(button.element);
    await flushPromises();
    expect(JSON.parse(localStorage.getItem("ui.list.prefs.v1.test.table.more") ?? "{}").paging).toBe("more");
    expect((await axe.run(wrapper.get("[data-testid=list-paging]").element, axeOptions)).violations).toEqual([]);
  });

  it("hides the mode toggle without definition.loadMore and the button when every row is shown", async () => {
    localStorage.clear();
    const { wrapper } = await setup(tableList("test.table.nomore", { loadMore: false }), make(3));
    expect(wrapper.find(".ui-paging__mode").exists()).toBe(false);
    cleanup();
    localStorage.setItem("ui.list.prefs.v1.test.table.all", JSON.stringify({ paging: "more" }));
    const all = await setup(tableList("test.table.all"), make(3));
    expect(all.wrapper.get(".ui-paging__shown").text()).toBe("3 of 3 rows shown");
    expect(all.wrapper.find("[data-load-more]").exists()).toBe(false);
  });
});
