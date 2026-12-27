import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListSkeleton, UiListState, UiListView, UiLogoLoader, useList } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

describe("UiListSkeleton", () => {
  it("has the shape of each view and is hidden from assistive tech", () => {
    const table = mountAttached(UiListSkeleton, { props: { view: "table", rows: 4, columns: 2 } });
    expect(table.findAll(".ui-list__skeleton-row")).toHaveLength(4);
    expect(table.attributes("aria-hidden")).toBe("true");
    expect(mountAttached(UiListSkeleton, { props: { view: "cards", rows: 3 } }).findAll(".ui-list__bone--block")).toHaveLength(3);
    expect(mountAttached(UiListSkeleton, { props: { view: "board", columns: 9 } }).findAll(".ui-list__skeleton--board > .ui-list__skeleton")).toHaveLength(4);
  });

  it("is what a loading list shows, announced once", async () => {
    const state = mountAttached(UiListState, { props: { status: "loading", view: "cards" } });
    expect(state.find("[role=status][aria-busy=true]").exists()).toBe(true);
    expect(state.find(".ui-list__skeleton--cards").exists()).toBe(true);
    expect(state.text()).toContain("Loading");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("replaces the loading state of a list view", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    const definition = defineList<{ id: string }>({ id: "t.skeleton", rowId: (r) => r.id, columns: [{ key: "id", label: "Id" }] });
    localStorage.clear();
    const Host = defineComponent({
      setup() {
        const list = useList(definition, { rows: ref([]), total: ref(0), loading: ref(true) });
        return () => h(UiListView as never, { list, label: "x" }); // reason: h cannot infer the generic row type
      },
    });
    const wrapper = mountAttached(Host, { global: { plugins: [router] } });
    expect(wrapper.find(".ui-list__skeleton--table").exists()).toBe(true);
  });
});

describe("UiLogoLoader", () => {
  it("shows the slotted logo with a status label and no violations", async () => {
    const loader = mountAttached(UiLogoLoader, {
      props: { label: "Завантаження", size: "3rem" },
      slots: { default: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg>' },
    });
    expect(loader.attributes("role")).toBe("status");
    // Inserted empty, filled after mount, so a screen reader does not skip it.
    expect(loader.text()).toBe("");
    await nextTick();
    expect(loader.find(".ui-logo-loader__logo svg").exists()).toBe(true);
    expect(loader.find(".ui-logo-loader__logo").attributes("aria-hidden")).toBe("true");
    expect(loader.text()).toContain("Завантаження");
    expect(loader.attributes("style")).toContain("--ui-logo-size: 3rem");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("switches its motion off under prefers-reduced-motion", () => {
    const css = readFileSync(resolve(__dirname, "../src/logoLoader.css"), "utf8");
    const reduced = css.slice(css.indexOf("prefers-reduced-motion"));
    expect(reduced).toMatch(/animation:\s*none/);
    const skeleton = readFileSync(resolve(__dirname, "../src/lists/lists.css"), "utf8");
    expect(skeleton.slice(skeleton.indexOf("prefers-reduced-motion"))).toMatch(/animation:\s*none/);
  });
});
