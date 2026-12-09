// Filter options from a loader: the helper (once, error, retry, array passthrough) and the panel's loading state.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { activeFilters, defineList, queryFromUrl, UiFiltersPanel, UserFacingError, useList, type FilterOption, type List, type ListFilter } from "../src";
import { filterOptions, filterOptionsState, loadFilterOptions, optionsPending, reloadFilterOptions } from "../src/lists/filterOptions";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const UNITS: readonly FilterOption[] = [
  { value: "a", label: "Unit A" },
  { value: "b", label: "Unit B" },
];

/** A loader that counts its calls and settles when the test says so. */
function controlled(): { load: () => Promise<readonly FilterOption[]>; calls: () => number; resolve: (options: readonly FilterOption[]) => void; reject: (error: unknown) => void } {
  let calls = 0;
  let resolve: (options: readonly FilterOption[]) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const load = (): Promise<readonly FilterOption[]> => {
    calls += 1;
    return new Promise((ok, fail) => {
      resolve = ok;
      reject = fail;
    });
  };
  return { load, calls: () => calls, resolve: (options) => resolve(options), reject: (error) => reject(error) };
}

describe("filter options helper", () => {
  it("passes an array through unchanged, never pending", async () => {
    const filter: ListFilter = { key: "unit", label: "Unit", kind: "multi", options: UNITS };
    expect(filterOptions(filter)).toBe(UNITS);
    expect(optionsPending(filter)).toBe(false);
    expect(filterOptionsState(filter)).toBeUndefined();
    await loadFilterOptions(filter);
    expect(filterOptions(filter)).toBe(UNITS);
  });

  it("calls the loader once, lazily, and shares the result", async () => {
    const loader = controlled();
    const filter: ListFilter = { key: "unit", label: "Unit", kind: "multi", options: loader.load };
    expect(optionsPending(filter)).toBe(true);
    expect(loader.calls()).toBe(0);
    const first = loadFilterOptions(filter);
    const second = loadFilterOptions({ ...filter });
    expect(filterOptionsState(filter)?.loading).toBe(true);
    loader.resolve(UNITS);
    await Promise.all([first, second]);
    await loadFilterOptions(filter);
    expect(loader.calls()).toBe(1);
    expect(filterOptions(filter)).toEqual(UNITS);
    expect(filterOptionsState(filter)?.loading).toBe(false);
    expect(optionsPending(filter)).toBe(false);
  });

  it("keeps the error, and a reload tries again", async () => {
    const loader = controlled();
    const filter: ListFilter = { key: "unit", label: "Unit", kind: "multi", options: loader.load };
    const run = loadFilterOptions(filter);
    loader.reject(new UserFacingError("Units are offline"));
    await run;
    expect(filterOptionsState(filter)?.error).toBeInstanceOf(UserFacingError);
    expect(optionsPending(filter)).toBe(true);
    const again = reloadFilterOptions(filter);
    expect(filterOptionsState(filter)?.error).toBeUndefined();
    loader.resolve(UNITS);
    await again;
    expect(loader.calls()).toBe(2);
    expect(filterOptions(filter)).toEqual(UNITS);
  });

  it("keeps URL values while pending and labels the chip once loaded", async () => {
    const loader = controlled();
    const definition = defineList<{ id: string }>({
      id: "test.loaded-options.query",
      rowId: (row) => row.id,
      columns: [{ key: "id", label: "Id" }],
      filters: [{ key: "unit", label: "Unit", kind: "multi", options: loader.load }],
    });
    const query = queryFromUrl(definition, { "f.unit": "a,zzz", "f.unit_not": "b" });
    expect(query.filters).toEqual({ unit: ["a", "zzz"] });
    expect(query.exclude).toEqual({ unit: ["b"] });
    expect(activeFilters(definition, query)[0]?.text).toBe("a, zzz");
    const run = loadFilterOptions(definition.filters?.[0] ?? { options: [] });
    loader.resolve(UNITS);
    await run;
    expect(activeFilters(definition, query)[0]?.text).toBe("Unit A, zzz");
    expect(queryFromUrl(definition, { "f.unit": "a,zzz" }).filters).toEqual({ unit: ["a"] });
  });
});

interface Row {
  id: string;
}

const Panel: Component = UiFiltersPanel;

async function setup(load: () => Promise<readonly FilterOption[]>, url = "/") {
  const definition = defineList<Row>({
    id: "test.loaded-options",
    rowId: (row) => row.id,
    columns: [{ key: "id", label: "Id", pinned: true }],
    filters: [{ key: "unit", label: "Unit", kind: "multi", options: load }],
  });
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0) });
      return () => h(Panel, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  return { wrapper, list };
}

async function open(wrapper: Awaited<ReturnType<typeof setup>>["wrapper"]): Promise<void> {
  const details = wrapper.get("details");
  (details.element as HTMLDetailsElement).open = true; // reason: the test opens the disclosure like a click would
  await details.trigger("toggle");
  await flushPromises();
}

afterEach(cleanup);

describe("filters panel with loaded options", () => {
  it("does not load before the panel opens, then shows loading, then the options", async () => {
    const loader = controlled();
    const { wrapper } = await setup(loader.load);
    expect(loader.calls()).toBe(0);
    await open(wrapper);
    expect(loader.calls()).toBe(1);
    const status = wrapper.get('[data-testid="filter-options-unit"]');
    expect(status.attributes("role")).toBe("status");
    expect(status.text()).toBe("Loading options…");
    expect(wrapper.get("fieldset").attributes("aria-busy")).toBe("true");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    loader.resolve(UNITS);
    await flushPromises();
    expect(wrapper.find('[data-testid="filter-options-unit"]').exists()).toBe(false);
    expect(wrapper.get("fieldset").attributes("aria-busy")).toBeUndefined();
    expect(wrapper.findAll("fieldset label").map((label) => label.text())).toEqual(["Unit A", "Unit B"]);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("shows the error with Try again, which loads again", async () => {
    const loader = controlled();
    const { wrapper } = await setup(loader.load);
    await open(wrapper);
    loader.reject(new UserFacingError("Units are offline"));
    await flushPromises();
    expect(wrapper.get('[data-testid="filter-options-unit"]').text()).toContain("Units are offline");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await wrapper.get('[data-testid="filter-options-retry-unit"]').trigger("click");
    expect(loader.calls()).toBe(2);
    expect(wrapper.get('[data-testid="filter-options-unit"]').text()).toBe("Loading options…");
    loader.resolve(UNITS);
    await flushPromises();
    expect(wrapper.findAll("fieldset label")).toHaveLength(2);
  });

  it("loads for an active value from the URL and then labels its chip", async () => {
    const loader = controlled();
    const { wrapper, list } = await setup(loader.load, "/?f.unit=b");
    expect(loader.calls()).toBe(1);
    expect(list.query.filters).toEqual({ unit: ["b"] });
    expect(wrapper.get(".ui-list__chip").text()).toContain("Unit: b");
    loader.resolve(UNITS);
    await flushPromises();
    expect(wrapper.get(".ui-list__chip").text()).toContain("Unit: Unit B");
  });
});
