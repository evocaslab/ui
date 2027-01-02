// 10,000 rows as cards draw one batch of 200; "Show 200 more" adds the next and keeps focus.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListView, useList, type List } from "../src";
import { cleanup, mountAttached } from "./helpers";

interface Job {
  id: string;
  name: string;
}

const definition = defineList<Job>({ id: "test.cardlimit", rowId: (row) => row.id, columns: [{ key: "name", label: "Name", pinned: true }] });

const View: Component = UiListView;

async function setup(count: number) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Job>;
  const rows = Array.from({ length: count }, (_, index) => ({ id: String(index), name: `Job ${String(index)}` }));
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(rows), total: ref(count) });
      list.prefs.view = "cards";
      return () => h(View, { list, label: "Jobs" });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("card limit", () => {
  it("starts 10,000 rows with 200 cards, adds 200 more on the button and keeps focus there", async () => {
    const { wrapper, list } = await setup(10_000);
    expect(wrapper.findAll(".ui-list__card")).toHaveLength(200);
    const button = wrapper.get<HTMLButtonElement>("[data-show-more]");
    expect(button.text()).toBe("Show 200 more");
    button.element.focus();
    await button.trigger("click");
    expect(wrapper.findAll(".ui-list__card")).toHaveLength(400);
    expect(document.activeElement).toBe(button.element);
    // A changed query starts again from one batch.
    list.query.q = "Job";
    await flushPromises();
    expect(wrapper.findAll(".ui-list__card")).toHaveLength(200);
  });

  it("focuses the first new card when the last batch takes the button away", async () => {
    const { wrapper, list } = await setup(250);
    expect(wrapper.get("[data-show-more]").text()).toBe("Show 50 more");
    await wrapper.get("[data-show-more]").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-show-more]").exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.findAll(".ui-list__card")[200]?.element);
    expect(list.focusIndex.value).toBe(200);
  });
});
