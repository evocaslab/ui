// The dashboard's period bar: every widget gets one period and comparison, and the address and a saved dashboard keep it.
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { browserDashboardStore, UiDashboard, useDashboard, type DashboardDefinition, type DashboardPeriod, type SavedDashboard } from "../src";
import { resolvePeriod } from "../src/dashboard/period";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const definition: DashboardDefinition = {
  id: "shop",
  widgets: [
    { id: "orders", title: "Orders", kind: "figure", sizes: ["s"], size: "s" },
    { id: "sales", title: "Sales", kind: "figure", sizes: ["s"], size: "s" },
  ],
  controls: { period: "last-7d", timeZone: "UTC" },
};
const KEY = "ui.dashboard.v1.shop";
const WEEK = "2026-03-04..2026-03-10";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-03-10T12:00:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const words = (period: DashboardPeriod | undefined): string =>
  period === undefined ? "none" : `${period.from}..${period.to}${period.compare === undefined ? "" : ` vs ${period.compare.from}..${period.compare.to}`}`;

const Host = defineComponent(() => {
  const dashboard = useDashboard(definition);
  const slots = Object.fromEntries(definition.widgets.map((w) => [w.id, ({ period }: { period: DashboardPeriod }) => h("p", words(period))]));
  return () => h(UiDashboard, { definition, dashboard, label: "Shop" }, slots);
});

async function open(address?: string): Promise<{ wrapper: VueWrapper; router: Router | undefined }> {
  let router: Router | undefined;
  if (address !== undefined) {
    router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push(address);
  }
  const wrapper = mountAttached(Host, router === undefined ? {} : { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

const widgets = (wrapper: VueWrapper): string[] => wrapper.findAll(".ui-dashboard__body p").map((p) => p.text());
const query = (router: Router | undefined): unknown => router?.currentRoute.value.query;

async function pick(wrapper: VueWrapper, token: string): Promise<void> {
  await wrapper.get("[data-period]").setValue(token);
  await flushPromises();
}

async function compare(wrapper: VueWrapper, on: boolean): Promise<void> {
  await wrapper.get("[data-compare]").setValue(on);
  await flushPromises();
}

async function press(wrapper: VueWrapper, name: string): Promise<void> {
  const button = wrapper.findAll("button").find((b) => (b.attributes("aria-label") ?? b.text()) === name);
  expect(button, name).toBeDefined();
  await button?.trigger("click");
  await flushPromises();
}

const mine: SavedDashboard = {
  name: "Mine",
  layout: { v: 1, items: [{ id: "sales", size: "s" }] },
  controls: { period: "yesterday", compare: "prev" },
};

describe("resolvePeriod", () => {
  const options = { today: "2026-03-10", weekStart: 1 as const };

  it("compares with the same number of days just before, and ends a running period today", () => {
    expect(resolvePeriod({ period: "this-month", compare: "prev" }, options)).toEqual({
      token: "this-month",
      from: "2026-03-01",
      to: "2026-03-10",
      compare: { from: "2026-02-19", to: "2026-02-28" },
    });
    expect(resolvePeriod({ period: "2026-04-01..2026-04-02", compare: "none" }, options)).toEqual({ token: "2026-04-01..2026-04-02", from: "2026-04-01", to: "2026-04-02" });
    expect(resolvePeriod({ period: "soon", compare: "none" }, options)).toBeUndefined();
  });
});

describe("UiDashboard period bar", () => {
  it("drives every widget and writes only what differs, keeping the other keys", async () => {
    const { wrapper, router } = await open("/?f.x=1&page=2&tab=a");
    expect(widgets(wrapper)).toEqual([WEEK, WEEK]);
    expect(query(router)).toEqual({ "f.x": "1", page: "2", tab: "a" });
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);

    await pick(wrapper, "today");
    await compare(wrapper, true);
    const today = "2026-03-10..2026-03-10 vs 2026-03-09..2026-03-09";
    expect(widgets(wrapper)).toEqual([today, today]);
    expect(query(router)).toEqual({ "f.x": "1", page: "2", tab: "a", "d.period": "today", "d.cmp": "prev" });

    await pick(wrapper, "last-7d");
    await compare(wrapper, false);
    expect(query(router)).toEqual({ "f.x": "1", page: "2", tab: "a" });
  });

  it("reads the address, also when it changes, and keeps chosen dates fixed", async () => {
    const { wrapper, router } = await open("/?d.period=2026-01-01..2026-01-02");
    expect(widgets(wrapper)[0]).toBe("2026-01-01..2026-01-02");
    const [from, to] = wrapper.findAll<HTMLInputElement>('input[type="date"]');
    await to?.setValue("2026-01-05");
    await flushPromises();
    expect(query(router)).toEqual({ "d.period": "2026-01-01..2026-01-05" });
    // A reversed range waits in its field until the other end fits.
    await from?.setValue("2026-02-01");
    expect(from?.element.value).toBe("2026-02-01");
    expect(query(router)).toEqual({ "d.period": "2026-01-01..2026-01-05" });

    await router?.push("/?d.period=today&d.cmp=prev");
    await flushPromises();
    expect(widgets(wrapper)[0]).toBe("2026-03-10..2026-03-10 vs 2026-03-09..2026-03-09");
    expect(wrapper.get<HTMLSelectElement>("[data-period]").element.value).toBe("today");
  });

  it("works without a router, and leaves a dashboard without controls as it was", async () => {
    const { wrapper } = await open();
    await pick(wrapper, "yesterday");
    expect(widgets(wrapper)[0]).toBe("2026-03-09..2026-03-09");
    cleanup();

    const { controls: _controls, ...plainDefinition } = definition;
    const plain = mountAttached(UiDashboard, { props: { definition: plainDefinition, label: "Shop" } });
    expect(plain.find("[data-period]").exists()).toBe(false);
  });

  it("opens the dashboard the address names with its period, and drops the differences on another", async () => {
    browserDashboardStore().write("shop", [{ ...mine, name: "First", controls: { period: "today" } }, mine]);
    const { wrapper, router } = await open("/?d=Mine&d.cmp=none");
    expect(widgets(wrapper)).toEqual(["2026-03-09..2026-03-09"]);
    expect(query(router)).toEqual({ d: "Mine", "d.cmp": "none" });

    await press(wrapper, "Standard dashboard");
    expect(widgets(wrapper)).toEqual([WEEK, WEEK]);
    expect(query(router)).toEqual({ d: "" });
    // The default one needs no name in the address.
    await press(wrapper, "First");
    expect(query(router)).toEqual({});

    await router?.push("/?d=Mine");
    await flushPromises();
    expect(widgets(wrapper)).toEqual(["2026-03-09..2026-03-09 vs 2026-03-08..2026-03-08"]);
  });

  it("shows a note and the default dashboard for an unknown name", async () => {
    browserDashboardStore().write("shop", [mine]);
    const { wrapper, router } = await open("/?d=Gone");
    expect(wrapper.text()).toContain("No saved dashboard is named Gone.");
    expect(widgets(wrapper)).toHaveLength(1);
    expect(query(router)).toEqual({ d: "Gone" });
  });

  it("is kept by a saved dashboard, with what this version does not know", async () => {
    browserDashboardStore().write("shop", [{ ...mine, controls: { ...mine.controls, by: "day" } } as SavedDashboard]);
    const { wrapper, router } = await open("/");
    await pick(wrapper, "prev-month");
    await press(wrapper, "Edit dashboard");
    await press(wrapper, "Save");
    const [saved] = JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedDashboard[];
    expect(saved?.controls).toEqual({ period: "prev-month", compare: "prev", by: "day" });
    expect(query(router)).toEqual({});
    expect(widgets(wrapper)[0]).toBe("2026-02-01..2026-02-28 vs 2026-01-04..2026-01-31");
  });
});
