import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, describeDateRange, DEFAULT_LIST_TEXT, UiListToolbar, UiSavedViewsMenu, useList, useToasts, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.menu",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true }],
  filters: [
    { key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }] },
    { key: "created", label: "Created", kind: "date-range" },
  ],
});

const Menu: Component = UiSavedViewsMenu;
const Toolbar: Component = UiListToolbar;

async function setup(component: Component, url = "/") {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h(component, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list };
}

afterEach(cleanup);

describe("UiSavedViewsMenu", () => {
  it("saves the current query and applies a view", async () => {
    const { wrapper, list } = await setup(Menu, "/?f.status=open");
    await wrapper.find("[data-save-open]").trigger("click");
    await wrapper.find("form input").setValue("Open");
    await wrapper.find("form").trigger("submit");
    list.setFilter("status", []);
    await wrapper.find("[data-view-apply]").trigger("click");
    await flushPromises();
    expect(list.query.filters.status).toEqual(["open"]);
  });

  it("opens as a list: the name field comes on request, takes the focus, and saving returns it to the button", async () => {
    const { wrapper } = await setup(Menu);
    wrapper.get<HTMLDetailsElement>("details").element.open = true;
    expect(wrapper.find("form").exists()).toBe(false);
    expect(wrapper.find(".ui-list__btn--primary").exists()).toBe(false);
    await wrapper.get("[data-save-open]").trigger("click");
    await flushPromises();
    expect(document.activeElement).toBe(wrapper.get("[data-view-name]").element);
    expect(wrapper.findAll(".ui-list__btn--primary")).toHaveLength(1);
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
    await wrapper.get("[data-view-name]").setValue("One");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find("form").exists()).toBe(false);
    expect(document.activeElement).toBe(wrapper.get("[data-save-open]").element);
  });

  it("Escape closes the name field first, then the menu", async () => {
    const { wrapper } = await setup(Menu);
    const menu = wrapper.get<HTMLDetailsElement>("details");
    menu.element.open = true;
    await wrapper.get("[data-save-open]").trigger("click");
    await flushPromises();
    await wrapper.get("[data-view-name]").trigger("keydown", { key: "Escape" });
    await flushPromises();
    expect(wrapper.find("form").exists()).toBe(false);
    expect(menu.element.open).toBe(true);
    expect(document.activeElement).toBe(wrapper.get("[data-save-open]").element);
    await wrapper.get("[data-save-open]").trigger("keydown", { key: "Escape" });
    expect(menu.element.open).toBe(false);
    expect(document.activeElement).toBe(wrapper.get("summary").element);
  });

  it("marks the current view, and no other, with aria-current", async () => {
    const { wrapper, list } = await setup(Menu);
    list.views.save("One", list.query);
    list.views.save("Two", list.query);
    list.views.saveFilters("Only filters", list.query);
    list.applyView("Two");
    await flushPromises();
    expect(wrapper.findAll("[aria-current]").map((entry) => entry.text())).toEqual(["Two"]);
    list.applyView("Only filters");
    await flushPromises();
    expect(wrapper.find("[data-saved-filter]").attributes("aria-current")).toBeUndefined();
  });

  it("moves between views with the arrow keys and applies with Enter's native click", async () => {
    const { wrapper, list } = await setup(Menu);
    for (const name of ["One", "Two"]) {
      list.views.save(name, list.query);
    }
    await flushPromises();
    const buttons = wrapper.findAll("[data-view-apply]");
    (buttons[0]?.element as HTMLElement).focus(); // reason: test focus on a button element
    await buttons[0]?.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(buttons[1]?.element);
    await buttons[1]?.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(buttons[0]?.element);
  });

  it("asks before removing: Delete shows Remove and Cancel, Cancel keeps the view", async () => {
    const { wrapper, list } = await setup(Menu);
    list.views.save("One", list.query);
    await flushPromises();
    await wrapper.find("[data-view-apply]").trigger("keydown", { key: "Delete" });
    expect(wrapper.find("[role=alert]").text()).toContain("One");
    const cancel = wrapper.findAll("button").find((button) => button.text() === DEFAULT_LIST_TEXT.cancel);
    await cancel?.trigger("click");
    expect(list.views.views.value).toHaveLength(1);
    await wrapper.find("[data-view-apply]").trigger("keydown", { key: "Delete" });
    await wrapper.find("[data-confirm-remove]").trigger("click");
    expect(list.views.views.value).toEqual([]);
  });

  it("says in a toast that removing the default view moved the default, and disables the default's star", async () => {
    const toasts = useToasts();
    toasts.clear();
    const { wrapper, list } = await setup(Menu);
    list.views.save("One", list.query);
    list.views.save("Two", list.query);
    await flushPromises();
    const stars = wrapper.findAll("[data-view-default]");
    expect(stars[0]?.attributes("aria-disabled")).toBe("true");
    expect(stars[1]?.attributes("aria-disabled")).toBeUndefined();
    await wrapper.find("[data-view-apply]").trigger("keydown", { key: "Delete" });
    await wrapper.find("[data-confirm-remove]").trigger("click");
    expect(list.views.defaultName.value).toBe("Two");
    expect(toasts.toasts.map((toast) => toast.message)).toEqual(["One was the default view; Two is now the default"]);
    expect(list.views.defaultChange.value).toBeNull();
    toasts.clear();
  });

  it("has no axe violations, open with a view and while asking", async () => {
    const { wrapper, list } = await setup(Menu);
    list.views.save("One", list.query);
    await flushPromises();
    await wrapper.find("summary").trigger("click");
    await wrapper.find("[data-view-apply]").trigger("keydown", { key: "Delete" });
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });
});

describe("date-range filter control", () => {
  it("picks a relative range and shows it in words in the chip", async () => {
    const { wrapper, list } = await setup(Toolbar);
    const select = wrapper.findAll("select").find((candidate) => candidate.attributes("aria-label") === "Created");
    await select?.setValue("last-7d");
    expect(list.query.filters.created).toEqual(["last-7d"]);
    await flushPromises();
    expect(wrapper.find(".ui-list__chips").text()).toContain("Last 7 days");
  });

  it("sets a custom range from two dates, and clears with Any time", async () => {
    const { wrapper, list } = await setup(Toolbar);
    const select = () => wrapper.findAll("select").find((candidate) => candidate.attributes("aria-label") === "Created");
    await select()?.setValue("custom");
    const [from, to] = wrapper.findAll("input[type=date]");
    await from?.setValue("2024-01-01");
    await to?.setValue("2024-01-31");
    expect(list.query.filters.created).toEqual(["2024-01-01..2024-01-31"]);
    await select()?.setValue("");
    expect(list.query.filters.created).toBeUndefined();
  });

  it("shows the days each preset means today, from the first weekday of the definition", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2024, 1, 29, 12)); // Thursday, local time
    try {
      const { wrapper } = await setup(Toolbar);
      const labels = (): string[] =>
        wrapper.findAll("select").find((candidate) => candidate.attributes("aria-label") === "Created")?.findAll("option").map((option) => option.text()) ?? [];
      expect(labels()).toContain("Today (2024-02-29)");
      expect(labels()).toContain("Last 7 days (2024-02-23 – 2024-02-29)");
      expect(labels()).toContain("Last week (2024-02-19 – 2024-02-25)");
      expect(labels()).toContain("Any time");
    } finally {
      vi.useRealTimers();
    }
  });

  it("describes tokens in words", () => {
    expect(describeDateRange("last-30d", DEFAULT_LIST_TEXT)).toBe("Last 30 days");
    expect(describeDateRange("prev-month", DEFAULT_LIST_TEXT)).toBe("Last month");
    expect(describeDateRange("2024-01-01..2024-01-31", DEFAULT_LIST_TEXT)).toBe("2024-01-01 – 2024-01-31");
  });
});
