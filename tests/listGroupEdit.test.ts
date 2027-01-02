// Step 5 of the list engine: grouping by one column (URL `group=`, folding headers, counts, subtotals, table and
// cards), inline edit of a cell (edit button, double-click, Enter, Escape, focus, error alert, auto-refresh pause,
// Undo) and bulk actions with a result summary (done, failed and why, Undo).
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { defineList, groupRows, UiListToolbar, UiListView, UserFacingError, useList, type List, type ListDefinition } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
  city: string;
  status: string;
  active: boolean;
  amount: number;
}

function makeRows(): Row[] {
  return [
    { id: "1", name: "Ann", city: "Kyiv", status: "open", active: true, amount: 10 },
    { id: "2", name: "Bob", city: "Lviv", status: "done", active: false, amount: 5 },
    { id: "3", name: "Cid", city: "Kyiv", status: "open", active: false, amount: 7 },
    { id: "4", name: "Dee", city: "", status: "open", active: true, amount: 1 },
  ];
}

interface Saves {
  calls: { key: string; id: string; value: string | boolean }[];
  fail: Error | null;
}

function definitionOf(saves: Saves, extra: Partial<ListDefinition<Row>> = {}): ListDefinition<Row> {
  const save = (key: string) => (row: Row, value: string | boolean): Promise<void> => {
    if (saves.fail !== null) return Promise.reject(saves.fail);
    saves.calls.push({ key, id: row.id, value });
    return Promise.resolve();
  };
  return defineList<Row>({
    id: "people",
    rowId: (row) => row.id,
    columns: [
      { key: "name", label: "Name", pinned: true, edit: { kind: "text", save: save("name") } },
      { key: "city", label: "City" },
      { key: "status", label: "Status", edit: { kind: "enum", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }], save: save("status") } },
      { key: "active", label: "Active", value: (row) => (row.active ? "yes" : "no"), edit: { kind: "boolean", save: save("active") } },
    ],
    groupBy: ["city", "status"],
    groupSummary: (rows) => `Total ${String(rows.reduce((sum, row) => sum + row.amount, 0))}`,
    bulkActions: [{ key: "archive", label: "Archive", run: () => undefined }],
    ...extra,
  });
}

const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

interface Setup {
  wrapper: VueWrapper;
  list: List<Row>;
  router: Router;
  saves: Saves;
  opened: Row[];
}

async function setup(options: { phone?: boolean; path?: string; extra?: Partial<ListDefinition<Row>> } = {}): Promise<Setup> {
  const phone = options.phone === true;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width") ? phone : !phone,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(options.path ?? "/");
  const saves: Saves = { calls: [], fail: null };
  const definition = definitionOf(saves, options.extra);
  const opened: Row[] = [];
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      const rows = ref(makeRows());
      list = useList(definition, { rows, total: ref(4), error: ref<unknown>(null) }, { refresh: () => undefined });
      return () => h("main", [h(Toolbar, { list }), h(View, { list, label: "People", onOpen: (row: Row) => opened.push(row) })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, router, saves, opened };
}

async function press(target: Element, key: string): Promise<KeyboardEvent> {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  await flushPromises();
  return event;
}

const cellOf = (wrapper: VueWrapper, rowAt: number, columnAt: number) => wrapper.findAll("tbody tr.ui-list__row")[rowAt]?.findAll("td")[columnAt];

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("grouping", () => {
  it("splits rows by the column in first-seen order, with count, subtotal and (none) for an empty value", () => {
    const definition = definitionOf({ calls: [], fail: null });
    const groups = groupRows(definition, makeRows(), "city");
    expect(groups.map((group) => [group.value, group.rows.length, group.summary])).toEqual([
      ["Kyiv", 2, "Total 17"],
      ["Lviv", 1, "Total 5"],
      ["", 1, "Total 1"],
    ]);
  });

  it("picks the column in the View menu and keeps it in the URL as group=", async () => {
    const { wrapper, router, list } = await setup();
    expect(wrapper.findAll("tbody")).toHaveLength(1);
    const select = wrapper.get<HTMLSelectElement>("select[data-group-by]");
    expect(select.findAll("option").map((option) => option.text())).toEqual(["Group by: No groups", "Group by: City", "Group by: Status"]);
    await select.setValue("city");
    await flushPromises();
    expect(list.query.group).toBe("city");
    expect(router.currentRoute.value.query.group).toBe("city");
    const bodies = wrapper.findAll("tbody");
    expect(bodies).toHaveLength(3);
    const header = bodies[0]?.get("th[scope=rowgroup]");
    expect(header?.text()).toContain("Kyiv (2)");
    expect(header?.get("[data-group-summary]").text()).toBe("Total 17");
    expect(bodies[2]?.text()).toContain("(none) (1)");
    await select.setValue("");
    await flushPromises();
    expect(router.currentRoute.value.query.group).toBeUndefined();
    expect(wrapper.findAll("tbody")).toHaveLength(1);
  });

  it("reads group= from the URL and ignores a column the definition does not offer", async () => {
    const offered = await setup({ path: "/?group=status" });
    expect(offered.list.query.group).toBe("status");
    expect(offered.wrapper.findAll("tbody")).toHaveLength(2);
    cleanup();
    const unknown = await setup({ path: "/?group=name" });
    expect(unknown.list.query.group).toBeUndefined();
    expect(unknown.wrapper.findAll("tbody")).toHaveLength(1);
  });

  it("folds a group with its header button (aria-expanded) and passes axe", async () => {
    const { wrapper } = await setup({ path: "/?group=city" });
    const toggle = wrapper.findAll("[data-group-toggle]")[0];
    expect(toggle?.attributes("aria-expanded")).toBe("true");
    expect(wrapper.findAll("tbody")[0]?.findAll("tr.ui-list__row")).toHaveLength(2);
    const button = toggle?.element;
    if (button instanceof HTMLElement) button.focus();
    await toggle?.trigger("click");
    expect(toggle?.attributes("aria-expanded")).toBe("false");
    expect(wrapper.findAll("tbody")[0]?.findAll("tr.ui-list__row")).toHaveLength(0);
    expect(document.activeElement).toBe(toggle?.element);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await toggle?.trigger("click");
    expect(wrapper.findAll("tbody")[0]?.findAll("tr.ui-list__row")).toHaveLength(2);
  });

  it("shows a heading per group over the cards on a phone, foldable, and passes axe", async () => {
    const { wrapper } = await setup({ phone: true, path: "/?group=status" });
    const headings = wrapper.findAll("h3.ui-list__grouphead");
    expect(headings.map((heading) => heading.get("button").text())).toEqual(["▾ open (3)", "▾ done (1)"]);
    const lists = wrapper.findAll("ul.ui-list__cards");
    expect(lists).toHaveLength(2);
    expect(lists[0]?.findAll("li.ui-list__card")).toHaveLength(3);
    await headings[0]?.get("button").trigger("click");
    expect(headings[0]?.get("button").attributes("aria-expanded")).toBe("false");
    expect(lists[0]?.isVisible()).toBe(false);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("inline edit", () => {
  it("opens a text editor from the edit button, saves on Enter and returns focus to the button", async () => {
    const { wrapper, list, saves } = await setup();
    const cell = cellOf(wrapper, 0, 1);
    const button = cell?.get("[data-cell-edit]");
    expect(button?.attributes("aria-label")).toBe("Edit Name: Ann");
    await button?.trigger("click");
    await flushPromises();
    const input = cellOf(wrapper, 0, 1)?.get<HTMLInputElement>("input[type=text]");
    expect(input?.element.value).toBe("Ann");
    expect(document.activeElement).toBe(input?.element);
    expect(list.editing.value).toBe(true);
    await input?.setValue("Anna");
    const event = await press(input?.element ?? document.body, "Enter");
    expect(event.defaultPrevented).toBe(true);
    expect(saves.calls).toEqual([{ key: "name", id: "1", value: "Anna" }]);
    expect(list.editing.value).toBe(false);
    expect(document.activeElement).toBe(cellOf(wrapper, 0, 1)?.get("[data-cell-edit]").element);
    expect(wrapper.get("[data-list-notice]").text()).toContain("Saved Name of Ann.");
  });

  it("cancels on Escape without saving, keeps the selection, and focus goes back to the button", async () => {
    const { wrapper, list, saves } = await setup();
    list.selection.toggle("2");
    await flushPromises();
    await wrapper.get("tbody tr.ui-list__row td:nth-child(2) [data-cell-edit]").trigger("click");
    await flushPromises();
    const input = wrapper.get<HTMLInputElement>("[data-cell-editor] input");
    await input.setValue("Zed");
    await press(input.element, "Escape");
    expect(saves.calls).toEqual([]);
    expect(list.selection.isSelected("2")).toBe(true);
    expect(wrapper.find("[data-cell-editor]").exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.get("tbody tr.ui-list__row td:nth-child(2) [data-cell-edit]").element);
  });

  for (const key of ["Enter", " "]) {
    it(`keeps the old value when ${key === " " ? "Space" : key} presses Cancel`, async () => {
      const { wrapper, saves } = await setup();
      await cellOf(wrapper, 0, 1)?.get("[data-cell-edit]").trigger("click");
      await flushPromises();
      await wrapper.get("[data-cell-editor] input").setValue("Zed");
      const cancel = wrapper.get<HTMLButtonElement>("[data-cell-cancel]");
      cancel.element.focus();
      const event = await press(cancel.element, key);
      // jsdom does not turn a key into a click; the browser does, unless the keydown was prevented.
      expect(event.defaultPrevented).toBe(false);
      await cancel.trigger("click");
      await flushPromises();
      expect(saves.calls).toEqual([]);
      expect(wrapper.find("[data-cell-editor]").exists()).toBe(false);
      expect(document.activeElement).toBe(wrapper.get("tbody tr.ui-list__row td:nth-child(2) [data-cell-edit]").element);
    });
  }

  it("opens on a double-click on the cell without opening the row; edits an enum with a select", async () => {
    const { wrapper, saves, opened } = await setup();
    await cellOf(wrapper, 0, 3)?.get(".ui-list__editcell").trigger("dblclick");
    await flushPromises();
    const select = wrapper.get<HTMLSelectElement>("[data-cell-editor] select");
    expect(select.element.value).toBe("open");
    await select.setValue("done");
    await wrapper.get("[data-cell-save]").trigger("click");
    await flushPromises();
    expect(saves.calls).toEqual([{ key: "status", id: "1", value: "done" }]);
    expect(opened).toEqual([]);
    // A double-click elsewhere on the row still opens it.
    await cellOf(wrapper, 0, 2)?.trigger("dblclick");
    expect(opened.map((row) => row.id)).toEqual(["1"]);
  });

  it("edits a boolean with a checkbox, and Undo saves the previous value", async () => {
    const { wrapper, saves } = await setup();
    await cellOf(wrapper, 1, 4)?.get("[data-cell-edit]").trigger("click");
    await flushPromises();
    const box = wrapper.get<HTMLInputElement>("[data-cell-editor] input[type=checkbox]");
    expect(box.element.checked).toBe(false);
    await box.setValue(true);
    await press(box.element, "Enter");
    expect(saves.calls).toEqual([{ key: "active", id: "2", value: true }]);
    await wrapper.get("[data-list-undo]").trigger("click");
    await flushPromises();
    expect(saves.calls[1]).toEqual({ key: "active", id: "2", value: false });
    expect(wrapper.get("[data-list-notice]").text()).toContain("Undone.");
    expect(wrapper.find("[data-list-undo]").exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.get("[data-list-notice-dismiss]").element);
  });

  it("keeps the editor open with an alert tied to the field when the save fails, and passes axe", async () => {
    const { wrapper, list, saves } = await setup();
    saves.fail = new UserFacingError("Name is taken");
    await cellOf(wrapper, 0, 1)?.get("[data-cell-edit]").trigger("click");
    await flushPromises();
    const input = wrapper.get<HTMLInputElement>("[data-cell-editor] input");
    await press(input.element, "Enter");
    const alert = wrapper.get("[data-cell-error]");
    expect(alert.attributes("role")).toBe("alert");
    expect(alert.text()).toBe("Not saved: Name is taken");
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(input.attributes("aria-describedby")).toBe(alert.attributes("id"));
    expect(list.editing.value).toBe(true);
    expect(document.activeElement).toBe(input.element);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("does not run list shortcuts from inside the editor", async () => {
    const { wrapper, list } = await setup();
    await cellOf(wrapper, 0, 1)?.get("[data-cell-edit]").trigger("click");
    await flushPromises();
    const input = wrapper.get("[data-cell-editor] input");
    await press(input.element, "?");
    expect(list.helpOpen.value).toBe(false);
  });
});

describe("bulk actions", () => {
  const runBulk = (result: unknown, undo?: () => void): Partial<ListDefinition<Row>> => ({
    bulkActions: [{ key: "close", label: "Close", run: () => Promise.resolve(result), ...(undo ? { undo } : {}) }],
  });

  it("summarises done and failed rows with each reason, keeps only the failed rows selected, and passes axe", async () => {
    const { wrapper, list } = await setup({ extra: runBulk({ done: 1, failed: [{ id: "3", reason: "Locked" }] }) });
    list.selection.toggle("1");
    list.selection.toggle("3");
    await flushPromises();
    await wrapper.get("[data-bulk-action=close]").trigger("click");
    await flushPromises();
    const notice = wrapper.get("[data-list-notice]");
    expect(notice.attributes("role")).toBe("status");
    expect(notice.text()).toContain("Close: 1 done, 1 failed.");
    expect(notice.get("[data-list-failures]").text()).toBe("Cid: Locked");
    expect(list.selection.isSelected("3")).toBe(true);
    expect(list.selection.isSelected("1")).toBe(false);
    expect(notice.find("[data-list-undo]").exists()).toBe(false);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("clears the selection after a clean run and offers Undo when the action has one", async () => {
    const undo = vi.fn();
    const { wrapper, list } = await setup({ extra: runBulk({ done: 2 }, undo) });
    list.selection.toggle("1");
    list.selection.toggle("2");
    await flushPromises();
    await wrapper.get("[data-bulk-action=close]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-list-notice]").text()).toContain("Close: 2 done.");
    expect(list.selection.any.value).toBe(false);
    await wrapper.get("[data-list-undo]").trigger("click");
    await flushPromises();
    expect(undo).toHaveBeenCalledWith({ mode: "ids", ids: ["1", "2"] }, { done: 2, failed: [] });
    expect(wrapper.get("[data-list-notice]").text()).toContain("Undone.");
    await wrapper.get("[data-list-notice-dismiss]").trigger("click");
    expect(wrapper.get("[data-list-notice]").text()).toBe("");
  });

  it("names why an Undo failed and is free again", async () => {
    const undo = vi.fn(() => Promise.reject(new UserFacingError("Server down")));
    const { wrapper, list } = await setup({ extra: runBulk({ done: 1 }, undo) });
    list.selection.toggle("1");
    await flushPromises();
    await wrapper.get("[data-bulk-action=close]").trigger("click");
    await flushPromises();
    await wrapper.get("[data-list-undo]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-list-notice]").text()).toContain("Undo failed: Server down");
    expect(list.changeBusy.value).toBe(false);
  });

  it("disables the bulk buttons while the action runs and names a rejected run", async () => {
    let finish: (value: unknown) => void = () => undefined;
    const pending = new Promise((resolve) => {
      finish = resolve;
    });
    const { wrapper, list } = await setup({ extra: { bulkActions: [{ key: "close", label: "Close", run: () => pending.then(() => Promise.reject(new UserFacingError("Server down"))) }] } });
    list.selection.toggle("1");
    await flushPromises();
    await wrapper.get("[data-bulk-action=close]").trigger("click");
    expect(wrapper.get("[data-bulk-action=close]").attributes("aria-disabled")).toBe("true");
    expect(wrapper.get("[data-bulk-busy]").text()).toBe("Working…");
    finish(undefined);
    await flushPromises();
    expect(wrapper.get("[data-bulk-action=close]").attributes("aria-disabled")).toBeUndefined();
    expect(wrapper.get("[data-list-notice]").text()).toContain("Close failed: Server down");
  });

  it("keeps the old behaviour for an action that returns nothing: no summary", async () => {
    const { wrapper, list } = await setup();
    list.selection.toggle("1");
    await flushPromises();
    await wrapper.get("[data-bulk-action=archive]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-list-notice]").text()).toBe("");
  });
});
