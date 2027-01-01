// UiAuditLog and useAuditLog: rows from a fake adapter, the time in a zone, link vs plain label, the details
// disclosure, facet and time filters by keyboard, Load older entries, loading/empty/error, axe. Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  DEFAULT_LIST_TEXT,
  DEFAULT_SHELL_TEXT,
  UiAuditLog,
  uiShellConfigKey,
  useAuditLog,
  type AuditEntry,
  type AuditLog,
  type AuditLogAdapter,
  type AuditLogPage,
  type AuditLogRequest,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const entries: AuditEntry[] = [
  {
    id: "e1",
    at: "2026-11-01T10:00:00Z",
    actor: { id: "u1", label: "Olena" },
    action: "invoice.approve",
    entity: { type: "invoice", id: "7", label: "INV-7" },
    details: { field: "status", to: "approved" },
  },
  { id: "e2", at: "2026-10-31T22:30:00Z", actor: { id: "u2", label: "Taras" }, action: "client.delete", entity: { type: "client", id: "9", label: "Acme" } },
  {
    id: "e3",
    at: "2026-10-30T08:00:00Z",
    actor: { id: "u1", label: "Olena" },
    action: "client.update",
    entity: { type: "client", id: "3", label: "Beta" },
    details: "Renamed by the import.",
  },
];

const facets: AuditLogPage["facets"] = {
  actor: [
    { value: "u1", label: "Olena", count: 2 },
    { value: "u2", label: "Taras", count: 1 },
  ],
  action: [
    { value: "invoice.approve", count: 1 },
    { value: "client.delete", count: 1 },
    { value: "client.update", count: 1 },
  ],
  entityType: [
    { value: "invoice", count: 1 },
    { value: "client", count: 2 },
  ],
};

interface Setup {
  wrapper: ReturnType<typeof mountAttached>;
  log: AuditLog;
  requests: AuditLogRequest[];
}

type Fetch = AuditLogAdapter["fetch"];

const pageOf = (rows: readonly AuditEntry[], next: string | null = null): AuditLogPage => ({ rows, facets, next });

async function setup(fetch: Fetch = () => Promise.resolve(pageOf(entries)), provide: Record<symbol, unknown> = {}): Promise<Setup> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  const requests: AuditLogRequest[] = [];
  const adapter: AuditLogAdapter = {
    fetch: (request) => {
      requests.push(request);
      return fetch(request);
    },
    actionLabel: { "invoice.approve": "Approved", "client.delete": "Deleted" },
    entityTypeLabel: (type) => (type === "invoice" ? "Invoice" : "Client"),
    itemHref: (type, id) => (type === "client" && id === "9" ? undefined : `/${type}s/${id}`),
  };
  let log!: AuditLog;
  const Host = defineComponent({
    setup() {
      log = useAuditLog(adapter, { timeZone: "Europe/Kyiv", locale: "en-GB", pageSize: 3 });
      return () => h(UiAuditLog, { log });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router], provide } });
  await flushPromises();
  return { wrapper, log, requests };
}

const bodyRows = (wrapper: Setup["wrapper"]) => wrapper.findAll("tbody tr.ui-list__row");

async function openFilters(wrapper: Setup["wrapper"]): Promise<void> {
  const details = wrapper.get<HTMLDetailsElement>('[data-testid="filters-pop"]');
  details.element.open = true;
  await details.trigger("toggle");
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  cleanup();
});

describe("UiAuditLog rows", () => {
  it("renders_time_in_zone_actor_action_and_item", async () => {
    const { wrapper, requests } = await setup();
    expect(requests[0]).toEqual({
      q: "",
      filters: { actor: [], action: [], entityType: [] },
      exclude: { actor: [], action: [], entityType: [] },
      cursor: null,
      limit: 3,
    });
    const rows = bodyRows(wrapper);
    expect(rows).toHaveLength(3);
    const time = rows[0]?.get("time");
    expect(time?.attributes("datetime")).toBe("2026-11-01T10:00:00Z");
    // 10:00 UTC is 12:00 in Kyiv (winter, UTC+2); 22:30 UTC on 31 Oct is already 1 Nov there.
    expect(time?.text()).toBe("1 Nov 2026, 12:00");
    expect(rows[1]?.get("time").text()).toBe("1 Nov 2026, 00:30");
    expect(rows[0]?.text()).toContain("Olena");
    expect(rows[0]?.text()).toContain("Approved");
    expect(rows[0]?.text()).toContain("Invoice");
    // An action without a label shows its key.
    expect(rows[2]?.text()).toContain("client.update");
  });

  it("item_is_a_link_when_the_adapter_gives_one_else_plain_text", async () => {
    const { wrapper } = await setup();
    const rows = bodyRows(wrapper);
    expect(rows[0]?.get("a.ui-audit__link").attributes("href")).toBe("/invoices/7");
    expect(rows[0]?.get("a.ui-audit__link").text()).toBe("INV-7");
    expect(rows[1]?.find("a").exists()).toBe(false);
    expect(rows[1]?.get(".ui-audit__plain").text()).toBe("Acme");
  });

  it("details_toggle_shows_pairs_text_or_none", async () => {
    const { wrapper } = await setup();
    const buttons = wrapper.findAll("tbody button[aria-expanded]");
    expect(buttons).toHaveLength(3);
    const first = buttons[0];
    expect(first?.attributes("aria-expanded")).toBe("false");
    await first?.trigger("click");
    expect(first?.attributes("aria-expanded")).toBe("true");
    const panel = wrapper.get(`#${first?.attributes("aria-controls") ?? "missing"}`);
    expect(panel.findAll("dt").map((dt) => dt.text())).toEqual(["field", "to"]);
    expect(panel.findAll("dd").map((dd) => dd.text())).toEqual(["status", "approved"]);
    await buttons[1]?.trigger("click");
    await buttons[2]?.trigger("click");
    const details = wrapper.findAll(".ui-audit__details").map((box) => box.text());
    expect(details).toEqual(["fieldstatustoapproved", DEFAULT_SHELL_TEXT.auditNoDetails, "Renamed by the import."]);
    await first?.trigger("click");
    expect(first?.attributes("aria-expanded")).toBe("false");
  });
});

describe("UiAuditLog filters", () => {
  it("facet_options_show_counts_and_are_keyboard_buttons", async () => {
    const { wrapper, requests } = await setup();
    await openFilters(wrapper);
    const olena = wrapper.get('[data-testid="facet-actor-u1"]');
    expect(olena.element.tagName).toBe("BUTTON");
    expect(olena.attributes("tabindex")).toBeUndefined();
    expect(olena.text()).toContain("Olena (2)");
    expect(wrapper.get('[data-testid="facet-entityType-client"]').text()).toContain("Client (2)");
    expect(wrapper.get('[data-testid="facet-action-invoice.approve"]').text()).toContain("Approved (1)");
    // A native button: Enter and Space fire click.
    await olena.trigger("click");
    await flushPromises();
    expect(requests.at(-1)?.filters.actor).toEqual(["u1"]);
    expect(requests.at(-1)?.cursor).toBeNull();
    await olena.trigger("click");
    await flushPromises();
    expect(requests.at(-1)?.filters.actor).toEqual([]);
    expect(requests.at(-1)?.exclude.actor).toEqual(["u1"]);
  });

  it("time_range_sends_first_and_last_day_in_the_zone", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-01T23:30:00Z"));
    const { wrapper, requests } = await setup();
    await openFilters(wrapper);
    const select = wrapper.get<HTMLSelectElement>('select[aria-label="Time"]');
    await select.setValue("last-7d");
    await flushPromises();
    // 23:30 UTC on 1 Nov is 2 Nov in Kyiv.
    expect(requests.at(-1)).toMatchObject({ from: "2026-10-27", to: "2026-11-02", cursor: null });
  });

  it("search_text_goes_to_the_adapter", async () => {
    const { wrapper, requests } = await setup();
    vi.useFakeTimers();
    await wrapper.get("input[type=search]").setValue("acme");
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await flushPromises();
    expect(requests.at(-1)?.q).toBe("acme");
  });
});

describe("UiAuditLog paging", () => {
  it("load_more_appends_the_next_cursor_page_then_says_the_end", async () => {
    const fetch: Fetch = (request) =>
      Promise.resolve(request.cursor === null ? pageOf(entries.slice(0, 2), "c2") : pageOf(entries.slice(2), null));
    const { wrapper, requests } = await setup(fetch);
    expect(bodyRows(wrapper)).toHaveLength(2);
    expect(wrapper.get(".ui-audit__count").text()).toBe("2 entries shown");
    expect(wrapper.get(".ui-audit__count").attributes("role")).toBe("status");
    const more = wrapper.get(".ui-audit__loadmore");
    expect(more.text()).toBe("Load older entries");
    await more.trigger("click");
    await flushPromises();
    expect(requests.at(-1)?.cursor).toBe("c2");
    expect(bodyRows(wrapper)).toHaveLength(3);
    expect(wrapper.find(".ui-audit__loadmore").exists()).toBe(false);
    expect(wrapper.get(".ui-audit__count").text()).toBe("3 entries shown, no older ones");
  });

  it("an_answer_to_an_older_query_is_dropped", async () => {
    const pending: ((page: AuditLogPage) => void)[] = [];
    const fetch: Fetch = () =>
      new Promise((resolve) => {
        pending.push(resolve);
      });
    const { log } = await setup(fetch);
    log.list.setFilter("actor", ["u2"]);
    await flushPromises();
    expect(pending).toHaveLength(2);
    pending[1]?.(pageOf(entries.slice(1, 2)));
    pending[0]?.(pageOf(entries));
    await flushPromises();
    expect(log.list.rows.value.map((row) => row.id)).toEqual(["e2"]);
  });

  it("asks for no older page with the old cursor while a new query loads", async () => {
    const pending: ((page: AuditLogPage) => void)[] = [];
    const fetch: Fetch = () =>
      new Promise((resolve) => {
        pending.push(resolve);
      });
    const { log, requests } = await setup(fetch);
    pending.shift()?.(pageOf(entries.slice(0, 1), "old"));
    await flushPromises();
    log.list.setFilter("actor", ["u2"]);
    await flushPromises();
    void log.loadMore();
    expect(requests.map((request) => request.cursor)).toEqual([null, null]);
  });

  it("marks Load more busy and disabled while the list loads again", async () => {
    const pending: ((page: AuditLogPage) => void)[] = [];
    const fetch: Fetch = () =>
      new Promise((resolve) => {
        pending.push(resolve);
      });
    const { wrapper, log } = await setup(fetch);
    pending.shift()?.(pageOf(entries.slice(0, 1), "old"));
    await flushPromises();
    expect(wrapper.get(".ui-audit__loadmore").attributes("aria-disabled")).toBeUndefined();
    log.list.setFilter("actor", ["u2"]);
    await flushPromises();
    expect(wrapper.get(".ui-audit__loadmore").attributes("aria-disabled")).toBe("true");
    expect(wrapper.get(".ui-audit__loadmore").attributes("aria-busy")).toBe("true");
  });

  it("can load older entries of a new query while an older page is still on its way", async () => {
    const pending: ((page: AuditLogPage) => void)[] = [];
    const fetch: Fetch = () =>
      new Promise((resolve) => {
        pending.push(resolve);
      });
    const { log, requests } = await setup(fetch);
    pending.shift()?.(pageOf(entries.slice(0, 1), "old"));
    await flushPromises();
    void log.loadMore();
    log.list.setFilter("actor", ["u2"]);
    await flushPromises();
    // pending: the older page of the old query, then the first page of the new one.
    pending[1]?.(pageOf(entries.slice(1, 2), "new"));
    await flushPromises();
    expect(log.loadingMore.value).toBe(false);
    void log.loadMore();
    expect(requests.at(-1)?.cursor).toBe("new");
  });

  it("keeps the rows and the cursor when an older page fails", async () => {
    let calls = 0;
    const { log, requests } = await setup(() => {
      calls += 1;
      return calls === 1 ? Promise.resolve(pageOf(entries.slice(0, 1), "old")) : Promise.reject(new Error("offline"));
    });
    await log.loadMore();
    await flushPromises();
    expect(log.list.rows.value.map((row) => row.id)).toEqual(["e1"]);
    expect(log.list.error.value).toBeInstanceOf(Error);
    expect(log.loadingMore.value).toBe(false);
    await log.loadMore();
    expect(requests.at(-1)?.cursor).toBe("old");
  });
});

describe("UiAuditLog states", () => {
  it("shows_loading_while_the_first_page_is_on_its_way", async () => {
    const { wrapper } = await setup(() => new Promise<AuditLogPage>(() => undefined));
    expect(wrapper.find('.ui-list__state[aria-busy="true"]').exists()).toBe(true);
    expect(bodyRows(wrapper)).toHaveLength(0);
    expect(wrapper.find(".ui-audit__more").exists()).toBe(false);
  });

  it("shows_empty_without_entries", async () => {
    const { wrapper } = await setup(() => Promise.resolve({ rows: [], next: null }));
    expect(wrapper.get(".ui-list__state[role=status]").text()).toBe(DEFAULT_SHELL_TEXT.auditEmpty);
    expect(bodyRows(wrapper)).toHaveLength(0);
  });

  it("shows_the_error_and_try_again_reloads", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = true;
    const { wrapper, requests } = await setup(() => (fail ? Promise.reject(new Error("offline")) : Promise.resolve(pageOf(entries))));
    expect(wrapper.get(".ui-list__state[role=alert]").text()).toContain(DEFAULT_LIST_TEXT.error);
    fail = false;
    const retry = wrapper.findAll(".ui-list__state[role=alert] button").find((button) => button.text() === "Try again");
    await retry?.trigger("click");
    await flushPromises();
    expect(requests).toHaveLength(2);
    expect(bodyRows(wrapper)).toHaveLength(3);
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });
});

describe("UiAuditLog texts and a11y", () => {
  it("texts_come_from_the_shell_config", async () => {
    const { wrapper } = await setup(undefined, {
      [uiShellConfigKey as symbol]: { text: { auditLabel: "Журнал дій", auditTime: "Час", auditLoadMore: "Завантажити старіші записи" } },
    });
    expect(wrapper.get("section.ui-audit").attributes("aria-label")).toBe("Журнал дій");
    expect(wrapper.findAll("thead th").map((th) => th.text())).toContain("Час");
  });

  it("has_no_axe_violations_with_details_and_filters_open", async () => {
    const { wrapper } = await setup();
    await wrapper.findAll("tbody button[aria-expanded]")[0]?.trigger("click");
    await openFilters(wrapper);
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
