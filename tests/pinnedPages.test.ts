import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter, RouterView, type Router } from "vue-router";

import { defineNav, type PinnedPages, type Pins, type PinsStore, UiAppShell, usePinnedPages, usePins, viewPinLocation } from "../src";
import PinnedTasksFixture from "./fixtures/PinnedTasksFixture.vue";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

const nav = defineNav([
  {
    id: "work",
    label: "Work",
    color: "blue",
    items: [
      { id: "tasks", label: "Tasks", to: "/tasks", icon: "M4 4h16v16H4z" },
      { id: "secret", label: "Secret", to: "/secret", permission: "secret" },
    ],
  },
]);

function memoryStore(locations: string[] = []): PinsStore {
  let saved = locations.map((location) => ({ location }));
  return {
    read: () => saved,
    write: (list) => {
      saved = [...list];
    },
  };
}

type TaskList = Parameters<InstanceType<typeof PinnedTasksFixture>["$props"]["ready"]>[0];

let router: Router;
let list: TaskList;
let pins: Pins;
let pinned: PinnedPages;

const Tasks = defineComponent({
  setup() {
    return () => h(PinnedTasksFixture, { pins, ready: (own: TaskList) => (list = own) });
  },
});

async function mount(locations: string[] = [], at = "/tasks") {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: { render: () => h("p", "Home") } },
      { path: "/tasks", component: Tasks },
      { path: "/secret", component: { render: () => null } },
    ],
  });
  await router.push(at);
  const Host = defineComponent({
    setup() {
      pins = usePins(memoryStore(locations));
      pinned = usePinnedPages({ pins, nav, lists: [{ id: "test.tasks", to: "/tasks" }], can: (permission) => permission !== "secret" });
      return () => h(UiAppShell, { pinned, embedded: true, path: router.currentRoute.value.path }, { default: () => h(RouterView) });
    },
  });
  // Vuetify for the "Manage views" dialog (`MovableDialog` reads its display).
  const wrapper = mountAttached(Host, { global: { plugins: [router, vuetify()] } });
  await flushPromises();
  return wrapper;
}

const links = (): string[] => [...document.querySelectorAll("a.ui-pins__link")].map((link) => link.textContent.trim());

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("pinned pages in the shell", () => {
  it("draws no group without pins", async () => {
    await mount();
    expect(document.querySelector(".ui-pins")).toBeNull();
    expect(pinned.commands.value).toEqual([]);
  });

  it("lists the pins in a group named 'Pinned pages', hides a forbidden page and passes axe", async () => {
    await mount(["tasks", "secret", viewPinLocation("test.tasks", "Open")]);
    expect(document.querySelector('nav[aria-label="Pinned pages"] .ui-pins__heading')?.textContent).toBe("Pinned pages");
    expect(links()).toEqual(["Tasks", "Open"]);
    expect(pinned.commands.value.filter((command) => command.when?.() !== false).map((command) => command.label)).toEqual(["Tasks", "Open"]);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("opens a view pin from the menu: the saved view is applied and the pin is current until the list changes", async () => {
    const wrapper = await mount([], "/");
    await router.push("/tasks");
    await flushPromises();
    list.setFilter("status", ["open"]);
    list.views.save("Open", list.query);
    pins.toggle(viewPinLocation("test.tasks", "Open"));
    await router.push("/");
    await flushPromises();
    await wrapper.get("a.ui-pins__link").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.path).toBe("/tasks");
    expect(list.query.filters).toEqual({ status: ["open"] });
    expect(list.activeView.value).toBe("Open");
    expect(wrapper.get("a.ui-pins__link").attributes("aria-current")).toBe("page");
    list.clearFilters();
    await flushPromises();
    expect(wrapper.get("a.ui-pins__link").attributes("aria-current")).toBeUndefined();
  });

  it("opens another view pin while the list is already shown, from a palette command", async () => {
    await mount();
    list.setFilter("status", ["open"]);
    list.views.save("Open", list.query);
    list.setFilter("status", ["done"]);
    list.views.save("Done", list.query);
    pins.toggle(viewPinLocation("test.tasks", "Open"));
    pins.toggle(viewPinLocation("test.tasks", "Done"));
    await flushPromises();
    for (const name of ["Open", "Done", "Open"]) {
      pinned.commands.value.find((command) => command.label === name)?.run();
      await flushPromises();
      expect(list.activeView.value).toBe(name);
      expect(list.query.filters).toEqual({ status: [name.toLowerCase()] });
    }
  });

  it("gives a palette command the menu entry's icon and group colour, for a view pin its list page's", async () => {
    await mount(["tasks", viewPinLocation("test.tasks", "Open")]);
    expect(pinned.commands.value.map((command) => [command.icon, command.color])).toEqual([
      ["M4 4h16v16H4z", "blue"],
      ["M4 4h16v16H4z", "blue"],
    ]);
  });

  it("pins the page from its heading", async () => {
    const wrapper = await mount();
    const toggle = wrapper.get('.ui-page__header button[aria-label="Pin page Tasks"]');
    await toggle.trigger("click");
    await flushPromises();
    expect(pins.isPinned("tasks")).toBe(true);
    expect(links()).toEqual(["Tasks"]);
    expect(wrapper.find('.ui-page__header button[aria-label="Unpin page Tasks"]').exists()).toBe(true);
  });

  it("drops the pin of a view removed in the views menu", async () => {
    const wrapper = await mount();
    list.views.save("All", list.query);
    await flushPromises();
    pins.toggle(viewPinLocation("test.tasks", "All"));
    await flushPromises();
    await wrapper.get('button[aria-label="Remove view All"]').trigger("click");
    await wrapper.get("[data-confirm-remove]").trigger("click");
    await flushPromises();
    expect(pins.pins.value).toEqual([]);
  });

  it("brings a view's pin back with its own label and place on Undo in Manage views", async () => {
    const wrapper = await mount(["tasks"]);
    list.views.save("All", list.query);
    await flushPromises();
    const pin = viewPinLocation("test.tasks", "All");
    pins.toggle(pin, "Everything");
    pins.move(pin, "earlier");
    await flushPromises();
    await wrapper.get("[data-manage-views]").trigger("click");
    await flushPromises();
    for (const selector of ["[data-remove]", "[data-undo]"]) {
      document.querySelector<HTMLButtonElement>(selector)?.click();
      await flushPromises();
    }
    expect(pins.pins.value).toEqual([{ location: pin, label: "Everything" }, { location: "tasks" }]);
  });

  it("puts the pin's move, rename and unpin controls on the keyboard path", async () => {
    const wrapper = await mount(["tasks", viewPinLocation("test.tasks", "Open")]);
    const items = wrapper.findAll(".ui-pins__item");
    await items[1]?.get('[data-move="earlier"]').trigger("click");
    await flushPromises();
    expect(links()).toEqual(["Open", "Tasks"]);
    const link = wrapper.get("a.ui-pins__link");
    (link.element as HTMLElement).focus();
    await link.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement?.textContent.trim()).toBe("Tasks");
  });
});
