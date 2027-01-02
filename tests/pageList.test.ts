import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import { axeOptions, cleanup, mountAttached } from "./helpers";
import PageListFixture from "./fixtures/PageListFixture.vue";

afterEach(cleanup);
// `useList` keeps its query in the route, so the fixture needs a router.
let router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
beforeEach(async () => {
  localStorage.clear();
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
});

const clean = async (): Promise<unknown[]> => (await axe.run(document.body, axeOptions)).violations;
const rows = [
  { id: "1", name: "North" },
  { id: "2", name: "South" },
  { id: "3", name: "East" },
];
const mount = (props: Record<string, unknown> = {}) => mountAttached(PageListFixture, { props, global: { plugins: [router] } });

describe("UiPageList with a list", () => {
  it("renders title, toolbar, rows, paging and refresh by itself", async () => {
    let calls = 0;
    const page = mount({ rows, refreshes: () => (calls += 1) });
    await flushPromises();
    expect(page.get("h1").text()).toBe("Reports");
    expect(page.find("[data-list-search]").exists()).toBe(true);
    expect(page.get("table").text()).toContain("North");
    expect(page.get("caption").text()).toBe("Reports");
    expect(page.find("[data-testid=list-paging]").exists()).toBe(true);
    await page.get(".ui-refresh button").trigger("click");
    expect(calls).toBe(1);
    expect(await clean()).toEqual([]);
  });

  it("drops the toolbar and the paging with noToolbar and noPaging", () => {
    const page = mount({ rows, bare: true, refreshes: () => undefined });
    expect(page.find("[data-list-search]").exists()).toBe(false);
    expect(page.find("[data-testid=list-paging]").exists()).toBe(false);
    expect(page.find(".ui-refresh").exists()).toBe(true);
    expect(page.get("table").text()).toContain("North");
  });

  it("passes the row slot on to the rows layout", async () => {
    const page = mount({ rows, slots: ["row"] });
    page.findComponent(PageListFixture).vm.list.prefs.view = "rows";
    await flushPromises();
    expect(page.findAll(".ui-list__line .my-row").map((node) => node.text())).toContain("North");
  });

  it("has no refresh button when the list cannot refresh", () => {
    expect(mount({ rows }).find(".ui-refresh").exists()).toBe(false);
  });

  it("shows the loading state, keeps the toolbar and hides the paging", async () => {
    const page = mount({ rows: [], loading: true });
    await flushPromises();
    expect(page.find(".ui-list__skeleton").exists()).toBe(true);
    expect(page.find("[data-list-search]").exists()).toBe(true);
    expect(page.find("table").exists()).toBe(false);
    expect(page.find("[data-testid=list-paging]").exists()).toBe(false);
    expect(await clean()).toEqual([]);
  });

  it("shows empty with the add button, which emits add", async () => {
    const page = mount({ rows: [] });
    await flushPromises();
    const add = page.findAll("button").find((button) => button.text() === "New report");
    expect(add).toBeDefined();
    await add?.trigger("click");
    expect(page.emitted("add")).toHaveLength(1);
    expect(await clean()).toEqual([]);
  });

  it.each([["with a list", { rows: [] }], ["with a list and an add button", { rows: [], addLabel: "Add a report" }]])("says the page's own empty sentence %s", async (_, props) => {
    const page = mount({ ...props, emptyText: "Nobody has added a report yet." });
    await flushPromises();
    expect(page.text()).toContain("Nobody has added a report yet.");
    expect(await clean()).toEqual([]);
  });

  it("shows no results for a search that matches nothing, and the toolbar stays", async () => {
    await router.push("/?q=zzz");
    const page = mount({ rows: [] });
    await flushPromises();
    expect(page.text()).toContain("zzz");
    expect(page.find("[data-list-search]").exists()).toBe(true);
    expect(await clean()).toEqual([]);
  });

  it("shows the error with a retry that emits retry", async () => {
    const page = mount({ rows: [], error: new Error("boom") });
    await flushPromises();
    const alert = page.get("[role=alert]");
    await alert.get("button").trigger("click");
    expect(page.emitted("retry")).toHaveLength(1);
    expect(page.text()).not.toContain("boom");
    expect(await clean()).toEqual([]);
  });

  it("emits rowClick for a row", async () => {
    const page = mount({ rows });
    await flushPromises();
    await page.get("tbody tr").trigger("click");
    expect(page.get("[data-testid=opened]").text()).toBe("North");
  });

  it.each([
    ["toolbar", ".my-toolbar", "[data-list-search]"],
    ["default", ".my-rows", "table"],
    ["paging", ".my-paging", "[data-testid=list-paging]"],
    ["refresh", ".my-refresh", ".ui-refresh"],
    ["header", ".my-header", "h1"],
  ])("replaces the %s part by its slot", async (slot, mine, standard) => {
    const page = mount({ rows, slots: [slot], refreshes: () => undefined });
    await flushPromises();
    expect(page.find(mine).exists()).toBe(true);
    expect(page.find(standard).exists()).toBe(false);
  });

  it("passes the rows' slots to the list and keeps the page's actions apart from a row's", async () => {
    const page = mount({ rows, slots: ["cell", "row-actions", "actions"] });
    await flushPromises();
    expect(page.get("tbody .my-cell").text()).toBe("NORTH");
    expect(page.get("tbody .my-action").text()).toBe("Archive North");
    expect(page.findAll(".my-page-action")).toHaveLength(1);
    expect(page.find("tbody .my-page-action").exists()).toBe(false);
  });

  it("forwards compact, searchSubmit and per-column cell-<key> slots", async () => {
    const page = mount({ rows, compact: true, searchSubmit: true, slots: ["cell-name"] });
    await flushPromises();
    expect(page.find(".ui-toolbar__compact").exists()).toBe(true);
    expect(page.find("[data-search-submit]").exists()).toBe(true);
    expect(page.get("tbody .my-col-cell").text()).toBe("[North]");
    expect(await clean()).toEqual([]);
  });

  it("keeps the page's action reachable when the app draws the empty state itself", async () => {
    const page = mount({ rows: [], action: { label: "New" }, slots: ["empty"] });
    await flushPromises();
    expect(page.get(".ui-page__actions .ui-action--primary").text()).toBe("New");
    const own = mount({ rows: [], action: { label: "New" } });
    await flushPromises();
    expect(own.find(".ui-page__actions .ui-action--primary").exists()).toBe(false);
  });

  it.each([
    ["empty", ".my-empty", { rows: [] }],
    ["error", ".my-error", { rows: [], error: new Error("x") }],
    ["loading", ".my-loading", { rows: [], loading: true }],
  ])("replaces the %s state by its slot", async (slot, mine, props) => {
    const page = mount({ ...props, slots: [slot] });
    await flushPromises();
    expect(page.find(mine).exists()).toBe(true);
  });

  it("replaces no-results by its slot", async () => {
    await router.push("/?q=zzz");
    const page = mount({ rows: [], slots: ["no-results"] });
    await flushPromises();
    expect(page.find(".my-none").exists()).toBe(true);
  });
});
