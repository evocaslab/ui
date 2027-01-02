// `UiRecordFacts`: the facts of a record from its `defineRecord`, with edit in place, Undo, and the next record.
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h, reactive } from "vue";

import { defineRecord, UiRecordFacts, UserFacingError } from "../src";
import { cleanup, mountAttached, runAxe, setProps, settleAxe } from "./helpers";

interface Order {
  id: string;
  name: string;
  status: string;
  due: string | null;
  tags: string[];
}

const state: { fail: Error | null; wait: Promise<void> } = { fail: null, wait: Promise.resolve() };
const record = defineRecord({
  id: "test.facts",
  rowId: (row: Order) => row.id,
  title: "name",
  locale: "en-GB",
  fields: {
    name: { label: "Order" },
    status: {
      label: "Status",
      options: [{ value: "new", label: "New" }, { value: "late", label: "Late" }],
      tone: (row) => (row.status === "late" ? "error" : undefined),
      edit: {
        kind: "enum",
        save: async (row, value) => {
          await state.wait;
          if (state.fail !== null) throw state.fail;
          row.status = value;
        },
      },
    },
    due: { label: "Due", kind: "date" },
    tags: { label: "Tags", kind: "tags" },
  },
});

const order = (id: string, extra: Partial<Order> = {}): Order => reactive({ id, name: `Order ${id}`, status: "new", due: null, tags: ["gift", "glass"], ...extra });
const fact = (wrapper: VueWrapper, key: string) => wrapper.get(`[data-fact="${key}"]`);
const open = (row: Order, props: Record<string, unknown> = {}, options: Record<string, unknown> = {}): VueWrapper =>
  mountAttached(UiRecordFacts, { props: { record, row, ...props }, ...options });

async function choose(wrapper: VueWrapper, value: string): Promise<void> {
  await fact(wrapper, "status").get("[data-cell-edit]").trigger("click");
  await fact(wrapper, "status").get("select").setValue(value);
  await fact(wrapper, "status").get("select").trigger("keydown", { key: "Enter" });
  await flushPromises();
}

beforeEach(() => {
  state.fail = null;
  state.wait = Promise.resolve();
});
afterEach(async () => {
  await settleAxe();
  cleanup();
});

describe("UiRecordFacts", () => {
  it("shows every field but the title, as the list shows it, and a word for an empty one", async () => {
    const wrapper = open(order("1", { due: "2026-03-05" }));
    expect(wrapper.findAll("dt").map((term) => term.text())).toEqual(["Status", "Due", "Tags"]);
    expect(fact(wrapper, "due").get("dd").text()).toBe("5 Mar 2026");
    expect(fact(wrapper, "tags").findAll(".ui-badge").map((chip) => chip.text())).toEqual(["gift", "glass"]);
    expect(fact(open(order("2")), "due").get("dd").text()).toBe("none");
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
  });

  it("shows the named fields in their order, and a slot's own value", () => {
    const wrapper = open(order("1"), { fields: ["due", "name"] }, { slots: { "fact-name": ({ row, text }: { row: Order; text: string }) => h("b", `${text} (${row.id})`) } });
    expect(wrapper.findAll("dt").map((term) => term.text())).toEqual(["Due", "Order"]);
    expect(wrapper.get("b").text()).toBe("Order 1 (1)");
  });

  it("marks a tone with a badge and an icon, and keeps the text", () => {
    const badge = fact(open(order("1", { status: "late" })), "status").get(".ui-badge");
    expect(badge.attributes("data-tone")).toBe("error");
    expect(badge.text()).toBe("Late");
    expect(badge.find("svg[aria-hidden=true]").exists()).toBe(true);
  });

  it("edits in place by keyboard, gives focus back and says what was saved", async () => {
    const row = order("1");
    const wrapper = open(row);
    await fact(wrapper, "status").get("[data-cell-edit]").trigger("click");
    await flushPromises();
    expect(document.activeElement?.tagName).toBe("SELECT");
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
    await fact(wrapper, "status").get("select").trigger("keydown", { key: "Escape" });
    await flushPromises();
    expect(row.status).toBe("new");
    await choose(wrapper, "late");
    expect(row.status).toBe("late");
    expect(document.activeElement).toBe(fact(wrapper, "status").get("[data-cell-edit]").element);
    const notice = wrapper.get("[data-facts-notice]");
    expect(notice.attributes("role")).toBe("status");
    expect(notice.text()).toContain("Order 1");
    expect(wrapper.emitted("saved")).toEqual([[row, "status"]]);
  });

  it("undoes the save, tells the page again and keeps focus in the notice", async () => {
    const row = order("1");
    const wrapper = open(row);
    await choose(wrapper, "late");
    await wrapper.get("[data-facts-undo]").trigger("click");
    await flushPromises();
    expect(row.status).toBe("new");
    expect(wrapper.emitted("saved")).toHaveLength(2);
    expect(document.activeElement).toBe(wrapper.get("[data-facts-dismiss]").element);
    await wrapper.get("[data-facts-dismiss]").trigger("click");
    expect(wrapper.get("[data-facts-notice]").text()).toBe("");
  });

  it("keeps the editor open with the reason when the save fails", async () => {
    state.fail = new UserFacingError("The order is locked.");
    const row = order("1");
    const wrapper = open(row);
    await choose(wrapper, "late");
    expect(fact(wrapper, "status").get("[role=alert]").text()).toContain("The order is locked.");
    expect(fact(wrapper, "status").find("select").exists()).toBe(true);
    expect(wrapper.emitted("saved")).toBeUndefined();
  });

  it("never keeps an open editor or the notice for the next record", async () => {
    const next = order("2");
    const wrapper = open(order("1"));
    await choose(wrapper, "late");
    await fact(wrapper, "status").get("[data-cell-edit]").trigger("click");
    await setProps(wrapper, { row: next });
    expect(wrapper.find("select").exists()).toBe(false);
    expect(wrapper.get("[data-facts-notice]").text()).toBe("");
    expect(next.status).toBe("new");
  });

  it("says nothing on the next record about a save that ends late", async () => {
    let finish = (): void => undefined;
    state.wait = new Promise((resolve) => {
      finish = resolve;
    });
    const first = order("1");
    const wrapper = open(first);
    await choose(wrapper, "late");
    await setProps(wrapper, { row: order("2") });
    finish();
    await flushPromises();
    expect(first.status).toBe("late");
    expect(wrapper.get("[data-facts-notice]").text()).toBe("");
  });

  it("names the record in the edit button, and puts no button on a field without edit", () => {
    const wrapper = open(order("1"));
    const buttons = wrapper.findAll("[data-cell-edit]");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.attributes("aria-label")).toContain("Order 1");
  });

  it("does not warn", () => {
    const warn = vi.spyOn(console, "warn");
    open(order("1"));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
