// Row links (`ListDefinition.rowHref`), Enter filling the side pane, and UiListDetail `open(id, { focus: false })`.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListView, useList, type List } from "../src";
import { UiListDetail } from "../src/layouts";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Item {
  id: string;
  title: string;
  status: string;
}

const items: Item[] = [
  { id: "1", title: "Alpha", status: "open" },
  { id: "2", title: "Beta", status: "done" },
];

const definition = defineList<Item>({
  id: "test.rowlinks",
  rowId: (row) => row.id,
  rowHref: (row) => `/items/${row.id}`,
  boardBy: "status",
  columns: [
    { key: "title", label: "Title", pinned: true },
    { key: "status", label: "Status" },
  ],
});

const View: Component = UiListView;

async function setup(view: "table" | "cards" | "board" = "table") {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  const rowClicks: Item[] = [];
  let list!: List<Item>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(items), total: ref(items.length), error: ref<unknown>(null) });
      list.prefs.view = view;
      return () =>
        h(View, {
          list,
          label: "Items",
          onRowClick: (row: Item) => rowClicks.push(row),
        });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, rowClicks };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("rowHref links", () => {
  for (const view of ["table", "cards", "board"] as const) {
    it(`renders real links in the ${view} layout without axe violations`, async () => {
      const { wrapper } = await setup(view);
      const links = wrapper.findAll("a.ui-list__rowlink");
      expect(links.map((link) => link.attributes("href"))).toEqual(["/items/1", "/items/2"]);
      expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    });
  }

  it("opens in place on plain click and lets modified clicks open a new tab", async () => {
    const { wrapper, rowClicks } = await setup("table");
    const link = wrapper.get("a.ui-list__rowlink");

    const plain = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    link.element.dispatchEvent(plain);
    await flushPromises();
    expect(plain.defaultPrevented).toBe(true);
    expect(rowClicks).toEqual([items[0]]);
    expect(wrapper.findAll("tbody tr")[0]?.attributes("data-active")).toBe("true");

    for (const init of [{ ctrlKey: true }, { metaKey: true }, { button: 1 }] as const) {
      const modified = new MouseEvent("click", { bubbles: true, cancelable: true, ...init });
      link.element.dispatchEvent(modified);
      await flushPromises();
      expect(modified.defaultPrevented).toBe(false);
    }
    expect(rowClicks).toHaveLength(1);
  });

  it("opens the row link in a new tab on Ctrl+click of another cell", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const { wrapper, rowClicks } = await setup("table");
    const statusCell = wrapper.findAll("tbody tr")[1]?.findAll("td")[1];
    expect(statusCell).toBeDefined();
    await statusCell?.trigger("click", { ctrlKey: true });
    expect(openSpy).toHaveBeenCalledWith("/items/2", "_blank", "noopener,noreferrer");
    expect(rowClicks).toEqual([]);
  });

  it("selects the active row and emits rowClick when Enter is pressed on a focused row", async () => {
    const { wrapper, rowClicks } = await setup("table");
    const root = wrapper.get(".ui-list");
    await root.trigger("keydown", { key: "j" });
    await root.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(wrapper.findAll("tbody tr")[0]?.attributes("data-active")).toBe("true");
    expect(rowClicks).toEqual([items[0]]);
  });
});

describe("UiListDetail following open", () => {
  it("keeps focus in the list when open is called with focus: false", async () => {
    // Side by side: with one pane the list is hidden once an item is open, so there is no focus to keep.
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1200);
    const id = ref<string | undefined>("1");
    const opens: Array<{ id: string; replace: boolean }> = [];
    const wrapper = mountAttached(
      defineComponent({
        setup: () => () =>
          h(
            UiListDetail,
            {
              itemId: id.value,
              detailLabel: "Item details",
              onOpen: (nextId: string, options: { replace: boolean }) => {
                opens.push({ id: nextId, replace: options.replace });
                id.value = nextId;
              },
            },
            {
              list: ({ open }: { open: (nextId: string, options?: { focus?: boolean }) => void }) => [
                h("button", { type: "button", "data-row": "1", onClick: () => open("1") }, "One"),
                h("button", { type: "button", "data-row": "2", onClick: () => open("2", { focus: false }) }, "Two"),
              ],
              detail: ({ itemId }: { itemId: string }) => h("h2", `Item ${itemId}`),
            },
          ),
      }),
    );
    await flushPromises();

    const rowTwo = wrapper.get<HTMLButtonElement>("[data-row='2']");
    rowTwo.element.focus();
    await rowTwo.trigger("click");
    await flushPromises();

    expect(opens).toEqual([{ id: "2", replace: true }]);
    expect(id.value).toBe("2");
    expect(document.activeElement).toBe(rowTwo.element);
  });
});
