import { flushPromises, type VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import {
  browserSavedViewsStore,
  defineList,
  type List,
  type Pins,
  UiListToolbar,
  UiManageViewsDialog,
  usePins,
  browserPinsStore,
  useList,
  useToasts,
  type ViewShareTarget,
} from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.dialog",
  rowId: (row) => row.id,
  columns: [{ key: "id", label: "Id", pinned: true }],
  filters: [{ key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }] }],
});

const Dialog: Component = UiManageViewsDialog;
const Toolbar: Component = UiListToolbar;
const targets: ViewShareTarget[] = [{ value: "team", label: "Support team" }];

async function setup(options: { foreign?: boolean; component?: Component; shareTargets?: ViewShareTarget[] } = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  localStorage.clear();
  if (options.foreign === true) {
    browserSavedViewsStore().write("test.dialog", [{ name: "Team", owner: "Ann", sharedWith: "team", query: { q: "team", sort: null, filters: {} } }]);
  }
  const open = ref(true);
  let list!: List<Row>;
  let pins!: Pins;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      pins = usePins(browserPinsStore("test.dialog", localStorage));
      list.views.save("Alpha", list.query);
      list.views.save("Beta", list.query);
      const props = () => ({ list, pins, shareTargets: options.shareTargets });
      return () =>
        options.component === undefined
          ? h(Dialog, { ...props(), modelValue: open.value, "onUpdate:modelValue": (value: boolean) => (open.value = value) })
          : h(options.component, props());
    },
  });
  const wrapper: VueWrapper = mountAttached(Host, { global: { plugins: [router, vuetify()] } });
  await flushPromises();
  return { wrapper, list, pins, open };
}

const names = (list: List<Row>): string[] => list.views.views.value.map((view) => view.name);

function find<T extends Element = HTMLButtonElement>(selector: string): T {
  const element = document.body.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
}

const inRow = (name: string, selector: string): string => `[data-view-row="${name}"] ${selector}`;

async function click(selector: string): Promise<void> {
  find<HTMLElement>(selector).click();
  await flushPromises();
}

async function type(selector: string, value: string): Promise<void> {
  const input = find<HTMLInputElement | HTMLSelectElement>(selector);
  input.value = value;
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  await flushPromises();
}

async function submit(selector: string): Promise<void> {
  find<HTMLFormElement>(selector).dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await flushPromises();
}

const announced = (): string => find<HTMLElement>("[data-announce]").textContent?.trim() ?? "";

afterEach(() => {
  cleanup();
  useToasts().clear();
});

describe("UiManageViewsDialog", () => {
  it("lists the views with named actions and passes axe", async () => {
    await setup({ foreign: true, shareTargets: targets });
    expect(find("[role=dialog]").textContent).toContain("Manage views");
    expect(find(inRow("Alpha", "[data-rename]")).getAttribute("aria-label")).toBe("Rename view Alpha");
    expect(find(inRow("Alpha", "[data-duplicate]")).getAttribute("aria-label")).toBe("Duplicate view Alpha");
    expect(find(inRow("Alpha", "[data-remove]")).getAttribute("aria-label")).toBe("Remove view Alpha");
    const results = await axe.run(dialogAxeContext, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("reorders with buttons, keeps focus on the view and says where it went", async () => {
    const { list } = await setup();
    expect(document.body.querySelector(inRow("Alpha", "[data-move=up]"))).toBeNull();
    await click(inRow("Alpha", "[data-move=down]"));
    expect(names(list)).toEqual(["Beta", "Alpha"]);
    expect(document.activeElement).toBe(find(inRow("Alpha", "[data-move=up]")));
    expect(announced()).toBe("Alpha: position 2 of 2");
  });

  it("renames inline, moves the pin and returns focus", async () => {
    const { list, pins } = await setup();
    pins.toggle("view:test.dialog/Beta");
    list.applyView("Beta");
    await click(inRow("Beta", "[data-rename]"));
    expect(document.activeElement).toBe(find("[data-rename-form] input"));
    await type("[data-rename-form] input", "Gamma");
    await submit("[data-rename-form]");
    expect(names(list)).toEqual(["Alpha", "Gamma"]);
    expect(list.activeView.value).toBe("Gamma");
    expect(pins.isPinned("view:test.dialog/Gamma")).toBe(true);
    expect(document.activeElement).toBe(find(inRow("Gamma", "[data-rename]")));
    expect(announced()).toBe("Renamed to Gamma");
  });

  it("keeps the form and says why when the name is taken", async () => {
    const { list } = await setup();
    await click(inRow("Beta", "[data-rename]"));
    await type("[data-rename-form] input", "Alpha");
    await submit("[data-rename-form]");
    expect(find<HTMLElement>("[data-rename-error]").textContent).toContain("A view named Alpha already exists");
    expect(find("[data-rename-form] input").getAttribute("aria-invalid")).toBe("true");
    expect(names(list)).toEqual(["Alpha", "Beta"]);
  });

  it("Escape leaves the rename form, not the dialog", async () => {
    const { list, open } = await setup();
    await click(inRow("Beta", "[data-rename]"));
    await type("[data-rename-form] input", "Other");
    find("[data-rename-form] input").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await flushPromises();
    expect(open.value).toBe(true);
    expect(document.body.querySelector("[data-rename-form]")).toBeNull();
    expect(names(list)).toEqual(["Alpha", "Beta"]);
    expect(document.activeElement).toBe(find(inRow("Beta", "[data-rename]")));
  });

  it("duplicates after the source and focuses the copy", async () => {
    const { list } = await setup();
    await click(inRow("Alpha", "[data-duplicate]"));
    expect(names(list)).toEqual(["Alpha", "Alpha (copy)", "Beta"]);
    expect(document.activeElement).toBe(find(inRow("Alpha (copy)", "[data-rename]")));
    expect(announced()).toBe("Copy Alpha (copy) added");
  });

  it("sets the default", async () => {
    const { list } = await setup();
    await click(inRow("Beta", "[data-view-default]"));
    expect(list.views.defaultName.value).toBe("Beta");
    expect(find(inRow("Beta", "[data-view-default]")).getAttribute("aria-pressed")).toBe("true");
  });

  it("removes at once and undoes from inside the dialog", async () => {
    const { list } = await setup();
    await click(inRow("Alpha", "[data-remove]"));
    expect(names(list)).toEqual(["Beta"]);
    expect(announced()).toBe("View Alpha removed. Alpha was the default view; Beta is now the default");
    expect(document.activeElement).toBe(find("[data-undo]"));
    await click("[data-undo]");
    expect(names(list)).toEqual(["Alpha", "Beta"]);
    expect(list.views.defaultName.value).toBe("Alpha");
    expect(document.body.querySelector("[data-undo]")).toBeNull();
    expect(document.activeElement).toBe(find(inRow("Alpha", "[data-rename]")));
  });

  it("offers the undo again as a toast when the dialog closes", async () => {
    const { list, open } = await setup();
    await click(inRow("Beta", "[data-remove]"));
    await click("[data-close]");
    expect(open.value).toBe(false);
    const toast = useToasts().toasts.at(-1);
    expect(toast?.message).toBe("View Beta removed");
    useToasts().act(toast!.id, toast!.actions[0]!);
    expect(names(list)).toEqual(["Alpha", "Beta"]);
  });

  it("shares a view and makes it private again", async () => {
    const { list } = await setup({ shareTargets: targets });
    const select = inRow("Beta", "select[data-scope]");
    expect(find(select).getAttribute("aria-label")).toBe("Who can see Beta");
    await type(select, "team");
    expect(list.views.views.value[1]?.sharedWith).toBe("team");
    await type(select, "");
    expect(list.views.views.value[1]?.sharedWith).toBeUndefined();
  });

  it("has no scope control without share targets", async () => {
    await setup();
    expect(document.body.querySelector("[data-scope]")).toBeNull();
  });

  it("another user's view can only be moved, copied or made the default", async () => {
    await setup({ foreign: true, shareTargets: targets });
    expect(find<HTMLElement>(`[data-view-row="Team"]`).textContent).toContain("Shared by Ann");
    for (const selector of ["[data-rename]", "[data-remove]", "[data-scope]"]) expect(document.body.querySelector(inRow("Team", selector))).toBeNull();
    for (const selector of ["[data-duplicate]", "[data-view-default]", "[data-move=down]"]) find(inRow("Team", selector));
  });

  it("opens from the saved views menu", async () => {
    await setup({ component: Toolbar });
    find<HTMLDetailsElement>("details.ui-views").open = true;
    expect(document.body.querySelector("[role=dialog]")).toBeNull();
    await click("[data-manage-views]");
    expect(find("[role=dialog]").textContent).toContain("Manage views");
  });

  it("UiSavedViewsMenu offers no removal of another user's view and refuses to save over it", async () => {
    const { list } = await setup({ component: Toolbar, foreign: true });
    const menu = find<HTMLElement>("details.ui-views");
    expect(menu.querySelector("[aria-label='Remove view Team']")).toBeNull();
    expect(menu.textContent).toContain("Shared by Ann");
    await click("details.ui-views [data-save-open]");
    await type("details.ui-views form input", "Team");
    await submit("details.ui-views form");
    expect(menu.querySelector("[role=alert]")?.textContent).toContain("Team is shared by Ann and read-only");
    expect(list.views.views.value[0]?.query.q).toBe("team");
  });
});
