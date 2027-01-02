// A list's and a chart's own keys show in the shortcut help, and its "single keys" switch turns them off.
import axe from "axe-core";
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, listKeyAction, sharedShortcuts, UiChart, UiChartFrame, UiListView, UiShortcutsHelp, useList, type ChartSpec, type List } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  sharedShortcuts.singleKeys.value = true;
  vi.unstubAllGlobals();
});

interface Row {
  id: string;
  name: string;
}

const definition = defineList<Row>({ id: "hints", rowId: (row) => row.id, columns: [{ key: "name", label: "Name" }] });

const View: Component = UiListView;

const chartSpec: ChartSpec = { kind: "line", title: "Orders", x: { field: "day", label: "Day", type: "time" }, y: { field: "n", label: "Orders" } };

/** The help's rows as "label: caps", under each group heading. */
function helpRows(): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  for (const section of document.body.querySelectorAll("[data-testid=shortcuts-help] section")) {
    groups[section.querySelector("h3")?.textContent ?? ""] = [...section.querySelectorAll(".ui-shortcuts__row")].map(
      (row) => `${row.querySelector("dt")?.textContent ?? ""}: ${[...row.querySelectorAll("kbd")].map((cap) => cap.textContent).join(" ")}`,
    );
  }
  return groups;
}

async function page(): Promise<{ list: List<Row>; show: () => Promise<void> }> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list: List<Row> | undefined;
  const shown = ref(true);
  mountAttached(
    defineComponent({
      setup() {
        const api = useList(definition, { rows: ref<readonly Row[]>([{ id: "1", name: "One" }]), total: ref(1) });
        list = api;
        return () => [shown.value ? h(View, { list: api, label: "Orders list" }) : null, h(UiShortcutsHelp, { modelValue: true })];
      },
    }),
    { global: { plugins: [router, vuetify()] } },
  );
  await flushPromises();
  if (list === undefined) throw new Error("no list");
  return {
    list,
    show: async () => {
      shown.value = false;
      await flushPromises();
    },
  };
}

describe("key hints in the shortcut help", () => {
  it("lists the list's keys under its label and drops them with the list", async () => {
    const { show } = await page();
    const rows = helpRows()["Orders list"] ?? [];
    expect(rows).toContain("Search: /");
    expect(rows).toContain("Next or previous row: J K");
    expect(document.body.querySelector("[data-testid=shortcuts-single-keys]")).not.toBeNull();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    await show();
    expect(helpRows()["Orders list"]).toBeUndefined();
  });

  it("switching single keys off stops the list's character keys, not Enter or Escape", () => {
    sharedShortcuts.singleKeys.value = false;
    for (const key of ["j", "k", "x", "/", "?"]) expect(listKeyAction(new KeyboardEvent("keydown", { key }))).toBeNull();
    expect(listKeyAction(new KeyboardEvent("keydown", { key: "Enter" }))).toBe("open");
    expect(listKeyAction(new KeyboardEvent("keydown", { key: "Escape" }))).toBe("clear");
    expect(listKeyAction(new KeyboardEvent("keydown", { key: "ArrowDown" }))).toBe("next");
    expect(listKeyAction(new KeyboardEvent("keydown", { key: "a", ctrlKey: true }))).toBe("selectPage");
  });

  it("lists the chart's keys under its title", async () => {
    mountAttached(
      defineComponent({ setup: () => () => [h(UiChart, { spec: chartSpec, rows: [{ day: "2026-01-01", n: 1 }] }), h(UiShortcutsHelp, { modelValue: true })] }),
      { global: { plugins: [vuetify()] } },
    );
    await flushPromises();
    const rows = helpRows().Orders ?? [];
    expect(rows).toContain("Fit to screen: F");
    expect(rows).toContain("Move between points: ← → ↑ ↓");
    expect(rows).toContain("Zoom in: +");
    // "Reset zoom" and panning are there only while the chart is zoomed.
    expect(rows.some((row) => row.startsWith("Reset zoom"))).toBe(false);
  });

  it("switching single keys off stops the chart frame's f and 0", async () => {
    const wrapper = mountAttached(defineComponent({ setup: () => () => h(UiChartFrame, { title: "Load", zoomed: true }) }), { global: { plugins: [vuetify()] } });
    await flushPromises();
    const frame = wrapper.findComponent(UiChartFrame);
    await frame.trigger("keydown", { key: "f" });
    expect(frame.emitted("update:fit")).toHaveLength(1);
    sharedShortcuts.singleKeys.value = false;
    await frame.trigger("keydown", { key: "f" });
    await frame.trigger("keydown", { key: "0" });
    expect(frame.emitted("update:fit")).toHaveLength(1);
    expect(frame.emitted("reset")).toBeUndefined();
  });
});
