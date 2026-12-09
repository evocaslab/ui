// The sort field and direction control in the View menu: shown for card layouts (no headers to click), not for tables.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiViewMenu, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.sortmenu",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", sortable: true },
    { key: "name", label: "Name", sortable: true },
    { key: "note", label: "Note" },
  ],
  defaultSort: { key: "id", direction: "asc" },
});

async function setup(view: "table" | "cards") {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      list.prefs.view = view;
      return () => h(UiViewMenu as object, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("sort menu for card layouts", () => {
  it("is absent in a table, where the headers sort", async () => {
    const { wrapper } = await setup("table");
    expect(wrapper.find("[data-sort-menu]").exists()).toBe(false);
  });

  it("offers only sortable columns and sets the sort", async () => {
    const { wrapper, list } = await setup("cards");
    const options = wrapper.findAll("[data-sort-menu] option").map((option) => option.attributes("value"));
    expect(options).toEqual(["", "id", "name"]);
    await wrapper.get("[data-sort-menu] select").setValue("name");
    expect(list.query.sort).toEqual({ key: "name", direction: "asc" });
  });

  it("flips the direction with the button and clears with the empty option", async () => {
    const { wrapper, list } = await setup("cards");
    await wrapper.get("[data-sort-flip]").trigger("click");
    expect(list.query.sort).toEqual({ key: "id", direction: "desc" });
    await wrapper.get("[data-sort-menu] select").setValue("");
    expect(list.query.sort).toBeNull();
    expect(wrapper.find("[data-sort-flip]").exists()).toBe(false);
  });

  it("has no axe violations", async () => {
    const { wrapper } = await setup("cards");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
