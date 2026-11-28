// The layout registry (S5 of docs/decisions/0002-list-engine-v2.md): the options group follows the current layout,
// and a saved view keeps the layout with its settings. The two test names are cited by a consumer's acceptance lines.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defaultListLayouts, defineList, defineListLayout, layoutOptions, UiListToolbar, UiListView, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Doc {
  id: string;
  title: string;
  status: string;
}

const rows: Doc[] = [
  { id: "1", title: "Alpha", status: "draft" },
  { id: "2", title: "Beta", status: "approved" },
];

const definition = defineList<Doc>({
  id: "test.layouts",
  rowId: (row) => row.id,
  columns: [
    { key: "title", label: "Title", pinned: true, sortable: true },
    { key: "status", label: "Status" },
  ],
  layouts: defaultListLayouts,
});

const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

async function setup() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Doc>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(rows), total: ref(rows.length), error: ref<unknown>(null) });
      return () => h("div", [h(Toolbar, { list }), h(View, { list, label: "Documents" })]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

function options(): { columns: boolean; density: boolean; cardSize: boolean } {
  const group = document.querySelector('[data-group="options"]');
  const summaries = [...(group?.querySelectorAll("summary") ?? [])].map((node) => node.textContent.trim());
  const buttons = [...(group?.querySelectorAll("button") ?? [])].map((node) => node.textContent.trim());
  return {
    columns: summaries.includes("Columns"),
    density: buttons.some((label) => label.startsWith("Density")),
    cardSize: (group?.querySelector("[data-card-size]") ?? null) !== null,
  };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("layout registry", () => {
  it("layout_options_follow_layout", async () => {
    const { wrapper, list } = await setup();
    const layoutButtons = [...document.querySelectorAll('[data-group="layout"] [data-layout]')].map((node) => node.getAttribute("data-layout"));
    expect(layoutButtons).toEqual(["table", "cards"]);

    expect(list.view.value).toBe("table");
    expect(options()).toEqual({ columns: true, density: true, cardSize: false });

    await wrapper.find('[data-layout="cards"]').trigger("click");
    expect(list.view.value).toBe("cards");
    expect(options()).toEqual({ columns: false, density: false, cardSize: true });

    const select = wrapper.find<HTMLSelectElement>("[data-card-size]");
    expect(select.attributes("aria-label")).toBe("Card size");
    await select.setValue("large");
    expect(list.prefs.cardSize).toBe("large");
    expect(document.querySelector(".ui-list")?.getAttribute("data-card-size")).toBe("large");
    // The options group stays one roving tab stop of the toolbar.
    expect(document.querySelector('[data-group="options"]')?.getAttribute("role")).toBe("group");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("saved_view_restores_layout", async () => {
    const { list } = await setup();
    list.setView("cards");
    list.prefs.cardSize = "large";
    list.views.save("Big cards", list.query);
    expect(list.views.layout("Big cards")).toMatchObject({ view: "cards", options: { cardSize: "large" } });

    list.setView("table");
    list.prefs.cardSize = "small";
    await flushPromises();
    expect(list.modified.value).toBe(true);

    list.applyView("Big cards");
    await flushPromises();
    expect(list.view.value).toBe("cards");
    expect(list.prefs.cardSize).toBe("large");
    expect(list.modified.value).toBe(false);
  });

  it("still applies a view saved before layouts kept their settings", async () => {
    localStorage.setItem(
      "ui.list.views.v1.test.layouts",
      JSON.stringify([{ name: "Old", query: { q: "", sort: null, filters: {} }, layout: { view: "cards", hidden: [], order: [] } }]),
    );
    const { list } = await setup();
    list.prefs.cardSize = "small";
    list.applyView("Old");
    await flushPromises();
    expect(list.view.value).toBe("cards");
    expect(list.prefs.cardSize).toBe("small");
    expect(list.modified.value).toBe(false);
  });

  it("answers which options a layout declares, none for an unknown one", () => {
    const board = defineListLayout({ id: "board", label: "Board", options: ["density"] });
    expect([...layoutOptions([...defaultListLayouts, board], "board")]).toEqual(["density"]);
    expect(layoutOptions(defaultListLayouts, "cards").has("cardSize")).toBe(true);
    expect(layoutOptions(defaultListLayouts, "nope").size).toBe(0);
  });
});
