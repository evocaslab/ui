// The calendar and list+calendar layouts: the calendar slot contract, highlight in both directions, the phone tabs,
// and that a saved or stored calendar view needs definition.calendar. Synthetic data.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiListToolbar, UiListView, useList, type List, type ListDefinition } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Shift {
  id: string;
  name: string;
  day: string;
}

const shifts: Shift[] = [
  { id: "1", name: "Morning", day: "2026-11-02" },
  { id: "2", name: "Night", day: "2026-11-03" },
];
const withCalendar = defineList<Shift>({
  id: "test.calendar",
  rowId: (row) => row.id,
  calendar: true,
  columns: [
    { key: "name", label: "Name", pinned: true, sortable: true },
    { key: "day", label: "Day" },
  ],
});
const withoutCalendar = defineList<Shift>({ ...withCalendar, id: "test.calendar.none", calendar: false });

const Toolbar: Component = UiListToolbar;
const View: Component = UiListView;

interface CalendarSlot {
  rows: Shift[];
  activeId: string | null;
  hoveredId: string | null;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
}

async function setup(view: "calendar" | "list+calendar" | "table", definition: ListDefinition<Shift> = withCalendar, clear = true) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  if (clear) localStorage.clear();
  let list!: List<Shift>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref(shifts), total: ref(2), error: ref<unknown>(null) });
      if (view !== "table") list.prefs.view = view;
      return () =>
        h("div", [
          h(Toolbar, { list }),
          h(View, { list, label: "Shifts" }, {
            calendar: (slot: CalendarSlot) =>
              h("ol", { "aria-label": "Days" }, slot.rows.map((row) =>
                h("li", { key: row.id }, h("button", {
                  type: "button",
                  "data-event": row.id,
                  "data-active": String(slot.activeId === row.id),
                  "data-hovered": String(slot.hoveredId === row.id),
                  onClick: () => slot.select(row.id),
                  onMouseenter: () => slot.hover(row.id),
                }, `${row.day} ${row.name}`))),
              ),
          }),
        ]);
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

afterEach(cleanup);

describe("calendar layouts", () => {
  for (const view of ["calendar", "list+calendar"] as const) {
    it(`${view}: the calendar slot renders, without axe violations`, async () => {
      const { wrapper } = await setup(view);
      expect(wrapper.find(".ui-list__calendar").exists()).toBe(true);
      expect(wrapper.findAll("[data-event]")).toHaveLength(2);
      expect(wrapper.find("table").exists()).toBe(false);
      expect(wrapper.findAll(".ui-list__card")).toHaveLength(view === "list+calendar" ? 2 : 0);
      expect(wrapper.find(".ui-list__panetabs").exists()).toBe(view === "list+calendar");
      const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
      expect(result.violations).toEqual([]);
    });
  }

  it("a card click highlights the calendar entry and an entry click highlights the card", async () => {
    const { wrapper } = await setup("list+calendar");
    await wrapper.findAll(".ui-list__card")[1]?.trigger("click");
    expect(wrapper.find('[data-event="2"]').attributes("data-active")).toBe("true");
    await wrapper.find('[data-event="1"]').trigger("click");
    expect(wrapper.findAll(".ui-list__card")[0]?.attributes("data-active")).toBe("true");
    await wrapper.find('[data-event="2"]').trigger("mouseenter");
    expect(wrapper.findAll(".ui-list__card")[1]?.attributes("data-hovered")).toBe("true");
  });

  it("the phone tabs switch to the calendar pane, named Calendar", async () => {
    const { wrapper } = await setup("list+calendar");
    const tabs = wrapper.findAll(".ui-list__panetabs button");
    expect(tabs[1]?.text()).toBe("Calendar");
    await tabs[1]?.trigger("click");
    expect(tabs[1]?.attributes("aria-pressed")).toBe("true");
    expect(wrapper.find(".ui-list--split").attributes("data-pane")).toBe("calendar");
  });

  it("the layout menu offers the calendar layouts only with definition.calendar", async () => {
    const shown = await setup("table");
    expect(shown.wrapper.text()).toContain("List and calendar");
    expect(shown.wrapper.find(".ui-list__calendar").exists()).toBe(false);
    cleanup();
    const hidden = await setup("table", withoutCalendar);
    expect(hidden.wrapper.text()).not.toContain("List and calendar");
  });

  it("the layout menu buttons switch to the calendar views", async () => {
    const { wrapper, list } = await setup("table");
    const button = wrapper.findAll("[data-group=layout] button").find((candidate) => candidate.text() === "Calendar");
    await button?.trigger("click");
    expect(list.prefs.view).toBe("calendar");
  });

  it("a stored calendar view falls back to the table when the definition has no calendar", async () => {
    localStorage.clear();
    localStorage.setItem("ui.list.prefs.v1.test.calendar.none", JSON.stringify({ view: "list+calendar" }));
    const { list } = await setup("table", withoutCalendar, false);
    expect(list.prefs.view).toBe("table");
  });

  it("a saved view keeps list+calendar and restores it", async () => {
    const { list } = await setup("list+calendar");
    list.views.save("Week", list.query);
    list.prefs.view = "table";
    list.applyView("Week");
    expect(list.prefs.view).toBe("list+calendar");
  });
});
