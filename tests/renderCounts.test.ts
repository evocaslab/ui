// Render counts of the paths apps really use. They are printed, not limited: the assertions only prove that the path
// ran, and that the counter sees a slowdown (the planted variant at the end). Two sizes each, so that growth worse
// than linear shows. Synthetic data.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component, type PropType } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, defineNav, UiListView, UiNav, useClientList, type List } from "../src";
import { renderChart } from "../src/chart/core";
import { cleanup, mountAttached } from "./helpers";
import { createCounter, report, type Counts } from "./renderCounter";

const SIZES = [50, 200] as const;
// Widened, as in tests/listTable.test.ts: `h()` cannot infer the generic row type of the component.
const View: Component = UiListView;

interface Row {
  id: string;
  name: string;
  city: string;
}

const make = (count: number): Row[] => Array.from({ length: count }, (_, i) => ({ id: String(i + 1), name: `Name ${String(i + 1)}`, city: `City ${String(i % 5)}` }));

const definition = (size: number) =>
  defineList<Row>({
    id: `test.counts.${String(size)}`,
    rowId: (row) => row.id,
    columns: [
      { key: "name", label: "Name", pinned: true },
      { key: "city", label: "City" },
    ],
    filters: [{ key: "city", label: "City", kind: "select" }],
    // A child component per row, as an app with a row menu has.
    rowActions: [{ key: "edit", label: "Edit", run: () => undefined }],
    table: { actionsMenu: true },
    pageSize: size,
  });

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function mountList(size: number) {
  const counter = createCounter();
  const data = counter.rows(make(size));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useClientList(definition(size), data);
      return () => h(View, { list, label: "People" });
    },
  });
  let wrapper!: ReturnType<typeof mountAttached>;
  const mounted = await counter.measure(() => {
    wrapper = mountAttached(Host, { global: { plugins: [router], mixins: [counter.mixin] } });
  });
  counter.observe(wrapper.element);
  const rows = () => wrapper.element.querySelectorAll("tbody tr.ui-list__row");
  return { counter, list, mounted, rows, nodes: wrapper.element.querySelectorAll("*").length };
}

describe("UiListView", () => {
  it.each(SIZES)("mounts %i rows", async (size) => {
    const { mounted, rows, nodes } = await mountList(size);
    expect(rows()).toHaveLength(size);
    expect(mounted.reads).toBeGreaterThan(0);
    report(`UiListView mount rows=${String(size)}`, { nodes, reads: mounted.reads, updates: mounted.updates });
  });

  it.each(SIZES)("activates one of %i rows", async (size) => {
    const { counter, rows } = await mountList(size);
    const counts = await counter.measure(() => {
      rows()[1]?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(rows()[1]?.getAttribute("data-active")).toBe("true");
    expect(counts.dom).toBeGreaterThan(0);
    report(`UiListView activate rows=${String(size)}`, counts);
  });
});

describe("useList", () => {
  it.each(SIZES)("changes one filter over %i rows", async (size) => {
    const { counter, list, rows } = await mountList(size);
    const counts = await counter.measure(() => {
      list.setFilter("city", ["City 1"]);
    });
    await flushPromises();
    expect(rows()).toHaveLength(size / 5);
    expect(counts.updates).toBeGreaterThan(0);
    report(`useList filter rows=${String(size)}`, counts);
  });
});

describe("renderChart", () => {
  it.each(SIZES)("draws %i points", async (size) => {
    const counter = createCounter();
    const data = counter.rows(Array.from({ length: size }, (_, i) => ({ day: i, total: (i * 7) % 23 })));
    let svg = "";
    let points = 0;
    const counts = await counter.measure(() => {
      const chart = renderChart({ kind: "line", title: "Totals", x: { field: "day", label: "Day", type: "number" }, y: { field: "total", label: "Total" } }, data);
      svg = chart.svg;
      points = chart.points.length;
    });
    expect(points).toBe(size);
    report(`renderChart points=${String(size)}`, { reads: counts.reads, svgElements: svg.match(/<[a-z]/gi)?.length ?? 0 });
  });
});

describe("UiNav", () => {
  it.each([20, 80])("changes the route with %i entries", async (size) => {
    const counter = createCounter();
    const perGroup = size / 4;
    const groups = defineNav(
      Array.from({ length: 4 }, (_, g) => ({
        id: `g${String(g)}`,
        label: `Group ${String(g)}`,
        items: Array.from({ length: perGroup }, (__, i) => ({ id: `g${String(g)}i${String(i)}`, label: `Page ${String(g)}.${String(i)}`, to: `/g${String(g)}/p${String(i)}` })),
      })),
    );
    const url = ref("/g0/p0");
    const Host = defineComponent({ setup: () => () => h(UiNav, { groups, url: url.value, label: "Menu" }) });
    const wrapper = mountAttached(Host, { global: { mixins: [counter.mixin] } });
    await flushPromises();
    counter.observe(wrapper.element);
    const counts = await counter.measure(() => {
      url.value = "/g1/p1";
    });
    expect(wrapper.element.querySelector("[aria-current=page]")?.getAttribute("href")).toBe("/g1/p1");
    expect(counts.updates).toBeGreaterThan(0);
    report(`UiNav route entries=${String(size)}`, { updates: counts.updates, dom: counts.dom });
  });
});

// The planted slowdown: each row child gets the active id instead of its own boolean, so every row renders again when
// one is activated. A fixture of the test; the library is not changed.
describe("planted activeId prop", () => {
  async function activate(size: number, planted: boolean): Promise<Counts> {
    const counter = createCounter();
    const data = counter.rows(make(size));
    const RowChild = defineComponent({
      props: { row: { type: Object as PropType<Row>, required: true }, active: { type: Boolean, default: false }, activeId: { type: String as PropType<string | null>, default: null } },
      setup: (props) => () => h("li", { "data-active": planted ? props.activeId === props.row.id : props.active }, props.row.name),
    });
    const activeId = ref<string | null>(null);
    const Parent = defineComponent({
      setup: () => () =>
        h(
          "ul",
          data.map((row) => h(RowChild, { key: row.id, row, ...(planted ? { activeId: activeId.value } : { active: activeId.value === row.id }) })),
        ),
    });
    const wrapper = mountAttached(Parent, { global: { mixins: [counter.mixin] } });
    await flushPromises();
    counter.observe(wrapper.element);
    const counts = await counter.measure(() => {
      activeId.value = "2";
    });
    expect(wrapper.element.querySelectorAll("li[data-active=true]")).toHaveLength(1);
    return counts;
  }

  it.each(SIZES)("raises the counts with %i rows", async (size) => {
    const correct = await activate(size, false);
    const planted = await activate(size, true);
    report(`planted correct rows=${String(size)}`, correct);
    report(`planted activeId rows=${String(size)}`, planted);
    expect(planted.updates).toBeGreaterThan(correct.updates);
    expect(planted.reads).toBeGreaterThan(correct.reads);
  });
});
