import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { UiPageDashboard, UiPageDetail, UiPageForm, UiPageList, UiPageReading, UiPageSettings, UiZoomBox, defineList, useList } from "../src";
import { cleanup, mountAttached } from "./helpers";

enableAutoUnmount(afterEach);
afterEach(cleanup);

/** Mounts the page without the slot, then adds it, as `<template v-if="loaded" #name>` does when data arrives. */
async function addLater(component: Component, props: Record<string, unknown>, slot: string) {
  const loaded = ref(false);
  const marker = () => h("b", { class: "late" }, "Late");
  const page = mountAttached(
    defineComponent(() => () => h(component, props, loaded.value ? { [slot]: marker } : {})),
  );
  await flushPromises();
  expect(page.find(".late").exists()).toBe(false);
  loaded.value = true;
  await flushPromises();
  return page;
}

describe("a slot that appears after the first render", () => {
  const ready = { title: "Report", status: "ready" };

  it.each([
    ["UiPageForm", UiPageForm, ready],
    ["UiPageDetail", UiPageDetail, ready],
    ["UiPageReading", UiPageReading, ready],
    ["UiPageSettings", UiPageSettings, { ...ready, sections: [] }],
    ["UiPageDashboard", UiPageDashboard, ready],
    ["UiPageList", UiPageList, ready],
  ])("%s shows it", async (_name, component, props) => {
    const page = await addLater(component, props, "meta");
    expect(page.find(".late").exists()).toBe(true);
  });

  it("UiZoomBox takes it as the title", async () => {
    const page = await addLater(UiZoomBox, {}, "title");
    expect(page.find(".ui-zoom__title .late").exists()).toBe(true);
  });

  it("UiPageList adds the column of a late `expand` slot", async () => {
    interface Row {
      id: string;
      name: string;
    }
    const definition = defineList<Row>({ id: "late", columns: [{ key: "name", label: "Name" }], rowId: (row) => row.id });
    // Widened: `h` cannot infer the row type of the generic component.
    const PageList: Component = UiPageList;
    const loaded = ref(false);
    // `useList` keeps its query in the route.
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    const page = mountAttached(
      defineComponent(() => {
        const list = useList(definition, { rows: ref([{ id: "a", name: "North" }]), total: ref(1), loading: ref(false), error: ref(null) });
        return () => h(PageList, { title: "Reports", list }, loaded.value ? { expand: () => "Details" } : {});
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    const columns = (): number => page.findAll("thead th").length;
    const before = columns();
    loaded.value = true;
    await flushPromises();
    expect(columns()).toBe(before + 1);
  });
});
