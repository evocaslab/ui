// Client-list loading and error states, end-aligned list columns, and the warning tone of the confirm dialog.
// Synthetic data only.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, UiConfirmDialog, type List } from "../src";
import { DEFAULT_ICONS } from "../src/dialogs/dialogText";
import ClientListFixture from "./fixtures/ClientListFixture.vue";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

interface Row {
  id: string;
  amount: number;
}

const definition = defineList<Row>({
  id: "test.states-align",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", pinned: true },
    { key: "amount", label: "Amount", align: "end", value: (row) => String(row.amount) },
  ],
});

async function mountList(options: { loading?: boolean; error?: unknown; rows?: Row[] }) {
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  const loading = ref(options.loading ?? false);
  const error = ref<unknown>(options.error ?? null);
  const rows = ref<readonly Row[]>(options.rows ?? []);
  let list!: List<Row>;
  let retries = 0;
  const Host = defineComponent({
    setup: () => () =>
      h(ClientListFixture, {
        definition,
        rows,
        loading,
        error,
        onRetry: () => (retries += 1),
        onList: (made: List<Row>) => (list = made),
      }),
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list, loading, error, rows, retries: () => retries };
}

afterEach(() => {
  cleanup();
});

describe("client list request state", () => {
  it("shows the loading state while there are no rows, then the rows", async () => {
    const { wrapper, list, loading, rows } = await mountList({ loading: true });
    expect(list.status.value).toBe("loading");
    expect(wrapper.find("tbody tr[data-row]").exists()).toBe(false);
    rows.value = [{ id: "a", amount: 5 }];
    loading.value = false;
    await flushPromises();
    expect(list.status.value).toBe("ready");
    expect(wrapper.text()).toContain("Amount");
  });

  it("shows the error state with Retry, which emits retry", async () => {
    const { wrapper, list, error, retries } = await mountList({ error: new Error("Server said no") });
    expect(list.status.value).toBe("error");
    const button = wrapper.findAll("button").find((b) => b.text() === "Try again");
    expect(button).toBeDefined();
    await button?.trigger("click");
    expect(retries()).toBe(1);
    error.value = null;
    await flushPromises();
    expect(list.status.value).toBe("empty");
    expect(await axe.run(document.body, axeOptions)).toHaveProperty("violations", []);
  });

  it("stays ready without loading and error refs", async () => {
    const { list } = await mountList({ rows: [{ id: "a", amount: 1 }] });
    expect(list.status.value).toBe("ready");
  });
});

describe("end-aligned columns", () => {
  it("marks the header and every cell of the column, and only that column", async () => {
    const { wrapper } = await mountList({
      rows: [
        { id: "a", amount: 5 },
        { id: "b", amount: 1200 },
      ],
    });
    const header = wrapper.get("th[data-key=amount]");
    expect(header.classes()).toContain("ui-list__end");
    expect(wrapper.get("th[data-key=id]").classes()).not.toContain("ui-list__end");
    const cells = wrapper.findAll("tbody td.ui-list__end");
    expect(cells.map((c) => c.text())).toEqual(["5", "1200"]);
  });

  it("styles it at the end edge with tabular figures", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(resolve(process.cwd(), "src/lists/lists.css"), "utf8");
    expect(css).toMatch(/th\.ui-list__end[^{]*\{[^}]*text-align: end[^}]*font-variant-numeric: tabular-nums/u);
  });
});

beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

describe("confirm dialog warning tone", () => {
  async function open(props: Record<string, unknown>) {
    mountAttached(defineComponent({ setup: () => () => h(UiConfirmDialog, { modelValue: true, title: "Change the rate?", confirmLabel: "Change", ...props }) }), { global: { plugins: [vuetify()] } });
    await new Promise((r) => setTimeout(r, 50));
    await nextTick();
  }

  it("focuses Cancel, paints the confirm button as a warning and shows the warning icon", async () => {
    await open({ warning: true });
    expect(document.querySelector("[data-testid=confirm-cancel]")?.hasAttribute("data-autofocus")).toBe(true);
    expect(document.querySelector("[data-testid=confirm-ok]")?.className).toContain("bg-warning");
    expect(document.querySelector("[data-testid=confirm-dialog] [data-testid=dialog-icon] path")?.getAttribute("d")).toBe(DEFAULT_ICONS.discardWarning);
    expect(document.querySelector(".ui-dialog-actions")?.classList.contains("ui-dialog-actions--destructive")).toBe(true);
    expect(await axe.run(document.body, { ...axeOptions, ...dialogAxeContext })).toHaveProperty("violations", []);
  });

  it("keeps the plain question on the primary button, focused", async () => {
    await open({});
    expect(document.querySelector("[data-testid=confirm-ok]")?.hasAttribute("data-autofocus")).toBe(true);
    expect(document.querySelector("[data-testid=confirm-ok]")?.className).not.toContain("bg-warning");
  });

  it("lets destructive win over warning", async () => {
    await open({ warning: true, destructive: true });
    expect(document.querySelector("[data-testid=confirm-ok]")?.className).toContain("bg-error");
  });
});
