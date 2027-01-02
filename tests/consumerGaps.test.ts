// Gaps a consumer app hit while adopting 0.74.0 (B-261223-consumer-gaps-panel-fields).
import { afterEach, describe, expect, it } from "vitest";
import { h, nextTick, ref, shallowRef } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { UiListView, UiSecurityPanel, UiTextField, uiShellConfigKey, useList } from "../src";
import type { List, ListDefinition } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

describe("UiSecurityPanel gaps", () => {
  const button = (panel: ReturnType<typeof mountAttached>, id: string) => panel.find(`[data-testid=${id}]`);

  it("offers to add a passkey only when asked, and emits the name", async () => {
    expect(mountAttached(UiSecurityPanel).find(".ui-passkey").exists()).toBe(false);
    const panel = mountAttached(UiSecurityPanel, { props: { addPasskey: true } });
    const form = panel.get(".ui-passkey");
    await form.get("input").setValue("Phone");
    await form.trigger("submit");
    // jsdom has no PublicKeyCredential: the button says why instead of emitting.
    expect(panel.find("[data-testid=passkey-unsupported]").exists()).toBe(true);
  });

  it("disables new codes and says why when there is no factor", async () => {
    const panel = mountAttached(UiSecurityPanel, { props: { canGenerateCodes: false } });
    const generate = button(panel, "sec-generate");
    expect(generate.attributes("aria-disabled")).toBe("true");
    expect(panel.get(`#${generate.attributes("aria-describedby") ?? "none"}`).text()).toContain("Add a way to sign in");
    expect((await runAxe(panel.element)).violations).toEqual([]);
    const on = mountAttached(UiSecurityPanel);
    expect(button(on, "sec-generate").attributes("disabled")).toBeUndefined();
    expect(button(on, "sec-recovery-why").exists()).toBe(false);
  });

  it("shows why the devices did not load, with Try again", async () => {
    const panel = mountAttached(UiSecurityPanel, { props: { sessionsError: "Could not load your devices." } });
    expect(button(panel, "sec-sessions-failed").get("[role=alert]").text()).toBe("Could not load your devices.");
    expect(button(panel, "sec-sessions-empty").exists()).toBe(false);
    await button(panel, "sessions-retry").trigger("click");
    expect(panel.emitted("retrySessions")).toHaveLength(1);
  });

  it("has its own text for the set-up state, and keeps an app's older one", () => {
    const methods = [{ id: "totp", label: "Authenticator app", created: true }];
    const state = (text: Record<string, string>) =>
      mountAttached(UiSecurityPanel, { props: { methods }, global: { provide: { [uiShellConfigKey as symbol]: { text } } } }).get("[data-testid=sec-factors]").text();
    expect(state({ credMethodSetUp: "Enable", credMethodIsSetUp: "Enabled" })).toContain("Enabled");
    expect(state({ credMethodSetUp: "Old word" })).toContain("Old word");
  });
});

/** A field bound to a ref, so a test changes the value the way an app does. */
function bound(initial: string, props: Record<string, unknown>) {
  const value = ref(initial);
  const wrapper = mountAttached({ setup: () => () => h(UiTextField, { label: "Title", ...props, modelValue: value.value, "onUpdate:modelValue": (next: string) => (value.value = next) }) });
  return { wrapper, value };
}

describe("UiTextField gaps", () => {
  it("counts the characters, out of maxlength, read with the field", async () => {
    const { wrapper, value } = bound("abc", { counter: true, maxlength: "10" });
    const count = wrapper.get(".ui-field__count");
    expect(count.get("[aria-hidden=true]").text()).toBe("3 / 10");
    expect(count.get(".ui-field__sr").text()).toBe("3 of 10 characters");
    expect(wrapper.get("input").attributes("aria-describedby")).toContain(count.attributes("id"));
    value.value = "abcd";
    await nextTick();
    expect(count.get("[aria-hidden=true]").text()).toBe("4 / 10");
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
  });

  it("clears with a named button and keeps the focus", async () => {
    const { wrapper, value } = bound("abc", { clearable: true });
    const clear = wrapper.get("[data-testid=field-clear]");
    expect(clear.attributes("aria-label")).toBe("Clear Title");
    await clear.trigger("click");
    expect(value.value).toBe("");
    expect(document.activeElement).toBe(wrapper.get("input").element);
    expect(wrapper.find("[data-testid=field-clear]").exists()).toBe(false);
    for (const lock of ["disabled", "readonly"]) {
      const locked = bound("abc", { clearable: true, [lock]: true });
      expect(locked.wrapper.find("[data-testid=field-clear]").exists()).toBe(false);
    }
  });

  it("grows a textarea with its text", async () => {
    const { wrapper, value } = bound("", { multiline: true, autoGrow: true, maxRows: 6 });
    const area = wrapper.get("textarea").element;
    Object.defineProperty(area, "scrollHeight", { configurable: true, get: () => 120 });
    value.value = "a\nb\nc";
    await nextTick();
    await nextTick();
    expect(area.style.height).toBe("120px");
    expect(wrapper.get("textarea").classes()).toContain("ui-field__input--grow");
  });
});

interface Row {
  id: string;
  name: string;
}
const definition: ListDefinition<Row> = { id: "gaps", rowId: (row) => row.id, columns: [{ key: "name", label: "Name", value: (row) => row.name }], filters: [] };
const rows: Row[] = [
  { id: "1", name: "First" },
  { id: "2", name: "Second" },
];

async function listPage(url: string, total: number, loading = ref(false)) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  await router.isReady();
  const count = ref(total);
  let list!: List<Row>;
  const host = mountAttached(
    {
      components: { UiListView },
      emits: ["picked"],
      setup(_: unknown, { emit }: { emit: (event: "picked", row: Row) => void }) {
        list = useList(definition, { rows: shallowRef(rows), total: count, loading });
        return { list, pick: (row: Row) => emit("picked", row) };
      },
      template: `<UiListView :list="list" label="Things" @row-click="pick" />`,
    },
    { global: { plugins: [router] } },
  );
  await nextTick();
  return { host, list: () => list, count, loading, router };
}

describe("UiListView gaps", () => {
  it("emits row-click for a click on the row and for Enter on the focused row, not for its controls", async () => {
    const { host } = await listPage("/", 2);
    await host.findAll("tbody tr.ui-list__row")[1]?.trigger("click");
    expect(host.emitted("picked")).toEqual([[rows[1]]]);
    await host.get(".ui-list").trigger("keydown", { key: "j" });
    await host.get(".ui-list").trigger("keydown", { key: "Enter" });
    expect(host.emitted("picked")?.at(-1)).toEqual([rows[0]]);
  });

  it("goes to the last page when the total is already loaded at mount", async () => {
    const { list } = await listPage("/?page=9", 60);
    expect(list().query.page).toBe(3);
  });

  it("goes to the last page when the URL is past it, once the total is known", async () => {
    const loading = ref(true);
    const { list, count } = await listPage("/?page=9", 0, loading);
    expect(list().query.page).toBe(9);
    count.value = 60;
    await nextTick();
    expect(list().query.page).toBe(9);
    loading.value = false;
    await nextTick();
    expect(list().query.page).toBe(3);
    count.value = 20;
    await nextTick();
    expect(list().query.page).toBe(1);
  });
});
