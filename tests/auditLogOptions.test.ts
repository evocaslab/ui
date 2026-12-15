// useAuditLog options: outcome and address columns, CSV export, click-to-filter, the item id and extra filters, and the
// blocked (forbidden / step-up) state. Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  UiAuditLog,
  useAuditLog,
  type AuditEntry,
  type AuditLog,
  type AuditLogOptions,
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
    outcome: "success",
    address: "203.0.113.5",
  },
  {
    id: "e2",
    at: "2026-10-31T22:30:00Z",
    actor: { id: "u2", label: "Taras" },
    action: "client.delete",
    entity: { type: "client", id: "9", label: "Acme" },
    outcome: "denied",
    address: "198.51.100.8",
  },
];

async function setup(
  options: AuditLogOptions = {},
  props: Record<string, unknown> = {},
  fetch: (request: AuditLogRequest) => Promise<{ rows: readonly AuditEntry[]; next: null }> = () => Promise.resolve({ rows: entries, next: null }),
) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  const requests: AuditLogRequest[] = [];
  let log!: AuditLog;
  const Host = defineComponent({
    setup() {
      log = useAuditLog(
        {
          fetch: (request) => {
            requests.push(request);
            return fetch(request);
          },
        },
        { timeZone: "Europe/Kyiv", locale: "en-GB", ...options },
      );
      return () => h(UiAuditLog, { log, ...props });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, log, requests };
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("UiAuditLog options", () => {
  it("shows_outcome_and_address_columns_only_when_asked", async () => {
    const plain = await setup();
    expect(plain.wrapper.findAll("thead th").map((th) => th.text())).not.toContain("Outcome");
    cleanup();
    const { wrapper } = await setup({ columns: ["outcome", "address"] });
    const heads = wrapper.findAll("thead th").map((th) => th.text());
    expect(heads).toEqual(expect.arrayContaining(["Outcome", "Address"]));
    expect(wrapper.text()).toContain("denied");
    expect(wrapper.text()).toContain("198.51.100.8");
  });

  it("exports_the_shown_rows_as_csv", async () => {
    const { log, wrapper } = await setup({ columns: ["outcome"] }, { exportable: true });
    const csv = log.csv();
    expect(csv).toContain('"Outcome"');
    expect(csv).toContain('"Olena"');
    expect(csv).toContain('"denied"');
    expect(wrapper.findAll("button").some((button) => button.text() === "Export CSV")).toBe(true);
  });

  it("filters_to_the_actor_when_its_name_is_clicked", async () => {
    const { wrapper, requests } = await setup({}, { clickToFilter: true });
    const button = wrapper.findAll("tbody button.ui-audit__filter").find((b) => b.text() === "Taras");
    await button?.trigger("click");
    await flushPromises();
    expect(requests.at(-1)?.filters.actor).toEqual(["u2"]);
  });

  it("sends_the_item_id_and_extra_filters_in_the_request", async () => {
    const { log, requests } = await setup({
      entityIdFilter: true,
      extraFilters: [{ key: "outcome", label: "Outcome", kind: "select", options: [{ value: "denied", label: "Denied" }] }],
    });
    log.filterBy("entityId", "9");
    log.list.setFilter("outcome", ["denied"]);
    await flushPromises();
    const last = requests.at(-1);
    expect(last?.entityId).toBe("9");
    expect(last?.extra).toEqual({ outcome: ["denied"] });
    expect(requests[0]?.entityId).toBeUndefined();
    expect(requests[0]?.extra).toBeUndefined();
  });

  it("shows_the_blocked_state_for_a_refused_read_and_retries", async () => {
    let refuse = true;
    const { wrapper, log, requests } = await setup(
      { classifyError: (error) => (error instanceof Error && error.message === "403" ? "forbidden" : undefined) },
      {},
      () => (refuse ? Promise.reject(new Error("403")) : Promise.resolve({ rows: entries, next: null })),
    );
    expect(log.blocked.value).toBe("forbidden");
    expect(wrapper.get("[role=alert]").text()).toContain("do not have access");
    expect(wrapper.find("table").exists()).toBe(false);
    refuse = false;
    await wrapper.get(".ui-audit__blocked button").trigger("click");
    await flushPromises();
    expect(requests).toHaveLength(2);
    expect(wrapper.find(".ui-audit__blocked").exists()).toBe(false);
    expect(wrapper.findAll("tbody tr.ui-list__row")).toHaveLength(2);
  });

  it("has_no_axe_violations_with_the_options_on", async () => {
    const { wrapper } = await setup({ columns: ["outcome", "address"], entityIdFilter: true }, { exportable: true, clickToFilter: true });
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
