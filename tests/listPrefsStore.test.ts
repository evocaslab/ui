// The list's last layout state through `UseListOptions.prefsStore` (B-261124-list-engine-ux-features, Persistence).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { browserListPrefsStore, defineList, UiListToolbar, useList, type List, type ListPrefs, type ListPrefsStore } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.prefs.store",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", pinned: true },
    { key: "kind", label: "Kind" },
  ],
});

const Toolbar: Component = UiListToolbar;

/** An app's per-user store: an in-memory map standing in for the app's cache of the server copy. */
function memoryStore(): ListPrefsStore & { data: Map<string, ListPrefs>; writes: (ListPrefs | null)[] } {
  const data = new Map<string, ListPrefs>();
  const writes: (ListPrefs | null)[] = [];
  return {
    data,
    writes,
    read: (id) => data.get(id),
    write(id, prefs) {
      writes.push(prefs);
      if (prefs === null) data.delete(id);
      else data.set(id, prefs);
    },
  };
}

async function setup(prefsStore?: ListPrefsStore) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) }, prefsStore === undefined ? {} : { prefsStore });
      return () => h(Toolbar, { list });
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

describe("prefsStore", () => {
  it("receives the changed prefs, gives them back on a fresh mount, and has no axe violations", async () => {
    const store = memoryStore();
    const first = await setup(store);
    first.list.prefs.density = "compact";
    first.list.prefs.hidden = ["kind"];
    await flushPromises();
    expect(store.data.get(definition.id)).toMatchObject({ density: "compact", hidden: ["kind"] });
    expect(localStorage.getItem(`ui.list.prefs.v1.${definition.id}`)).toBeNull();
    cleanup();

    const second = await setup(store);
    expect(second.list.prefs.density).toBe("compact");
    expect(second.list.prefs.hidden).toEqual(["kind"]);
    expect((await axe.run(second.wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("keeps a plain copy, not the live reactive state", async () => {
    const store = memoryStore();
    const { list } = await setup(store);
    list.prefs.hidden = ["kind"];
    await flushPromises();
    list.prefs.hidden.push("id");
    expect(store.data.get(definition.id)?.hidden).toEqual(["kind"]);
  });

  it("ignores what the definition no longer accepts", async () => {
    const store = memoryStore();
    store.data.set(definition.id, { view: "map", hidden: ["ghost", "id"], density: "weird" } as unknown as ListPrefs); // reason: a stale server copy
    const { list } = await setup(store);
    expect(list.prefs.view).toBe("table");
    expect(list.prefs.hidden).toEqual([]);
    expect(list.prefs.density).toBe("comfortable");
  });

  it("is cleared through the store by Reset to default", async () => {
    const store = memoryStore();
    const { wrapper, list } = await setup(store);
    list.prefs.view = "cards";
    await flushPromises();
    expect(store.data.has(definition.id)).toBe(true);
    await wrapper.get("[data-reset-default]").trigger("click");
    await flushPromises();
    expect(list.prefs.view).toBe("table");
    expect(store.writes.at(-1)).toBeNull();
    expect(store.data.has(definition.id)).toBe(false);
  });

  it("does not break the list when the store throws", async () => {
    const broken: ListPrefsStore = {
      read: () => {
        throw new Error("offline");
      },
      write: () => {
        throw new Error("offline");
      },
    };
    const { wrapper, list } = await setup(broken);
    expect(list.prefs.view).toBe("table");
    list.prefs.density = "compact";
    await flushPromises();
    expect(list.prefs.density).toBe("compact");
    expect(wrapper.find("[data-reset-default]").exists()).toBe(true);
  });

  it("defaults to this browser's localStorage", async () => {
    const first = await setup();
    first.list.prefs.view = "cards";
    await flushPromises();
    expect(JSON.parse(localStorage.getItem(`ui.list.prefs.v1.${definition.id}`) ?? "{}")).toMatchObject({ view: "cards" });
    cleanup();
    expect((await setup()).list.prefs.view).toBe("cards");
    expect(browserListPrefsStore().read(definition.id)).toMatchObject({ view: "cards" });
    browserListPrefsStore().write(definition.id, null);
    expect(localStorage.getItem(`ui.list.prefs.v1.${definition.id}`)).toBeNull();
  });
});
