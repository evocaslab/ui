// More behavior pinned: edge cases, clean-up and round trips that the per-area test files do not cover.
import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter, type LocationQuery, RouterView, type Router } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  RouteAnnouncer,
  UiAccordion,
  UiCollapsible,
  pageCount,
  pageOffset,
  useDisclosure,
  useUnsavedGuard,
  useUrlState,
  type UnsavedGuard,
} from "../src";
import { cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("paging edge cases", () => {
  it("handles a size of 1, exact multiples and the first page", () => {
    expect(pageCount(5, 1)).toBe(5);
    expect(pageCount(50, 25)).toBe(2);
    expect(pageCount(51, 25)).toBe(3);
    expect(pageOffset(1, 1)).toBe(0);
    expect(pageOffset(2, 1)).toBe(1);
  });

  it("agrees with itself: the last page starts inside the list", () => {
    for (const total of [1, 24, 25, 26, 99, 100]) {
      const last = pageCount(total, 25);
      expect(pageOffset(last, 25)).toBeLessThan(Math.max(total, 1));
      expect(pageOffset(last, 25) + 25).toBeGreaterThanOrEqual(total);
    }
  });
});

describe("RouteAnnouncer edge cases", () => {
  const text = (w: ReturnType<typeof mount>) => w.get("[data-testid=route-announcer]").text();

  it("says the title again for a second navigation to a page with the same title", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "Home" } });
    await w.setProps({ path: "/a", title: "Item" });
    expect(text(w)).toBe("Item");
    await w.setProps({ path: "/b", title: "Item" });
    expect(text(w)).toBe("Item");
  });

  it("clears the previous title as soon as a navigation starts", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "Home" } });
    await w.setProps({ path: "/a", title: "A" });
    await w.setProps({ path: "/b", title: "" });
    expect(text(w)).toBe("");
  });

  it("announces a title that is already set when the path changes in the same tick", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "Home" } });
    await w.setProps({ path: "/a", title: "A" });
    await w.setProps({ path: "/b", title: "B" });
    expect(text(w)).toBe("B");
  });

  it("stays silent when the first title only arrives after the first load", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "" } });
    await w.setProps({ title: "Home" });
    expect(text(w)).toBe("");
  });
});

describe("UiCollapsible and UiAccordion edge cases", () => {
  it("remembers the user's toggle under persist-key and restores it after a remount", async () => {
    const first = mountAttached(UiCollapsible, { props: { persistKey: "demo.help" }, slots: { title: "Help", default: "x" } });
    await first.get("button").trigger("click");
    expect(localStorage.getItem("disclosure.v1.demo.help")).toBe("1");
    first.unmount();
    cleanup();
    const second = mountAttached(UiCollapsible, { props: { persistKey: "demo.help" }, slots: { title: "Help", default: "x" } });
    expect(second.get("button").attributes("aria-expanded")).toBe("true");
  });

  it("opens by reveal at mount without remembering it", () => {
    const w = mountAttached(UiCollapsible, { props: { reveal: true, persistKey: "demo.err" }, slots: { title: "T", default: "x" } });
    expect(w.get("button").attributes("aria-expanded")).toBe("true");
    expect(localStorage.getItem("disclosure.v1.demo.err")).toBeNull();
  });

  it("gives each collapsible its own ids", () => {
    const Two = defineComponent({
      render: () => [h(UiCollapsible, null, { title: () => "A", default: () => "a" }), h(UiCollapsible, null, { title: () => "B", default: () => "b" })],
    });
    const w = mountAttached(Two);
    const [a, b] = w.findAll("button");
    expect(a?.attributes("id")).not.toBe(b?.attributes("id"));
    expect(a?.attributes("aria-controls")).not.toBe(b?.attributes("aria-controls"));
    for (const button of [a, b]) {
      expect(document.getElementById(button?.attributes("aria-controls") ?? "")).not.toBeNull();
    }
  });

  it("labels the region by its trigger and makes it a group", () => {
    const w = mountAttached(UiCollapsible, { slots: { title: "T", default: "x" } });
    const region = document.getElementById(w.get("button").attributes("aria-controls") ?? "");
    expect(region?.getAttribute("role")).toBe("group");
    expect(region?.getAttribute("aria-labelledby")).toBe(w.get("button").attributes("id"));
    expect(region?.hasAttribute("inert")).toBe(true);
  });

  function accordion(initial: string | null) {
    const current = ref<string | null>(initial);
    const App = defineComponent({
      setup: () => () =>
        h(UiAccordion, { modelValue: current.value, "onUpdate:modelValue": (v: string | null) => (current.value = v) }, () =>
          ["a", "b", "c"].map((name) => h(UiCollapsible, { name, key: name }, { title: () => name, default: () => name })),
        ),
    });
    const w = mountAttached(App);
    const expanded = () => w.findAll("button").map((b) => b.attributes("aria-expanded"));
    return { current, w, expanded };
  }

  it("starts with the section named by v-model open, or none", () => {
    expect(accordion("b").expanded()).toEqual(["false", "true", "false"]);
    expect(accordion(null).expanded()).toEqual(["false", "false", "false"]);
  });

  it("follows v-model changes from code, including closing all", async () => {
    const { current, expanded } = accordion("a");
    current.value = "c";
    await nextTick();
    expect(expanded()).toEqual(["false", "false", "true"]);
    current.value = null;
    await nextTick();
    expect(expanded()).toEqual(["false", "false", "false"]);
  });

  it("reports null in v-model when the open section is closed by the user", async () => {
    const { current, w } = accordion("a");
    await w.findAll("button")[0]?.trigger("click");
    expect(current.value).toBeNull();
  });
});

describe("useDisclosure ARIA wiring", () => {
  it("gives triggerAttrs that follow the open state and match the ids", () => {
    let d!: ReturnType<typeof useDisclosure>;
    mountAttached(
      defineComponent({
        setup() {
          d = useDisclosure({ defaultOpen: true });
          return () => h("div");
        },
      }),
    );
    expect(d.triggerAttrs.value).toEqual({ id: d.triggerId, "aria-expanded": true, "aria-controls": d.regionId });
    d.toggle();
    expect(d.triggerAttrs.value["aria-expanded"]).toBe(false);
    expect(d.regionId).not.toBe(d.triggerId);
  });
});

// A list screen's URL state, with a hand-edited or hostile URL and a full round trip.
interface State {
  page: number;
  q: string;
  sort: string;
}
const fromQuery = (query: LocationQuery): State => ({
  page: Math.max(1, Number(query.page) || 1),
  q: typeof query.q === "string" ? query.q : "",
  sort: query.sort === "desc" ? "desc" : "asc",
});
const toQuery = (s: State): Record<string, string> => ({
  ...(s.page > 1 ? { page: String(s.page) } : {}),
  ...(s.q === "" ? {} : { q: s.q }),
  ...(s.sort === "asc" ? {} : { sort: s.sort }),
});

async function listScreen(initial: string, keys: (keyof State)[] = ["q", "sort"]) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(initial);
  let state!: State;
  const w = mount(
    defineComponent({
      setup() {
        state = useUrlState(fromQuery, toQuery, keys);
        return () => h("div");
      },
    }),
    { global: { plugins: [router] } },
  );
  return { router, state, w };
}

describe("useUrlState round trips and edge cases", () => {
  it("shows garbage in the URL as the defaults, without rewriting the URL", async () => {
    const { router, state } = await listScreen("/?page=abc&sort=sideways&q=");
    expect(state).toEqual({ page: 1, q: "", sort: "asc" });
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/?page=abc&sort=sideways&q=");
  });

  it("round-trips: what the URL shows is what the next screen reads", async () => {
    const first = await listScreen("/");
    first.state.q = "ünï çødé & more";
    first.state.sort = "desc";
    await flushPromises();
    const url = first.router.currentRoute.value.fullPath;
    first.w.unmount();
    const second = await listScreen(url);
    expect(second.state).toEqual({ page: 1, q: "ünï çødé & more", sort: "desc" });
  });

  it("does not reset the page when only the page changes, and keeps it in the URL", async () => {
    const { router, state } = await listScreen("/?q=a");
    state.page = 3;
    await flushPromises();
    expect(state.page).toBe(3);
    expect(router.currentRoute.value.query).toEqual({ q: "a", page: "3" });
  });

  it("goes back to the defaults and drops them from the URL", async () => {
    const { router, state } = await listScreen("/?q=a&page=2");
    state.q = "";
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({});
  });

  it("replaces the history entry instead of adding one per change", async () => {
    const { router, state } = await listScreen("/");
    const before = window.history.length;
    state.q = "x";
    await flushPromises();
    state.q = "xy";
    await flushPromises();
    expect(window.history.length).toBe(before);
    expect(router.currentRoute.value.query).toEqual({ q: "xy" });
  });

  it("follows router.back() to the earlier state, keeping that page", async () => {
    const { router, state } = await listScreen("/?page=2");
    await router.push("/?page=4&q=z");
    await flushPromises();
    router.back();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
    expect(state).toEqual({ page: 2, q: "", sort: "asc" });
  });

  it("stops writing to the URL after the screen unmounts", async () => {
    const { router, state, w } = await listScreen("/");
    const replace = vi.spyOn(router, "replace");
    w.unmount();
    state.q = "late";
    await flushPromises();
    expect(replace).not.toHaveBeenCalled();
  });
});

// useUnsavedGuard on its own (the DiscardDialog tests are in dialogs.test.ts).
async function guarded(initialOpen = true) {
  const open = ref(initialOpen);
  const model = ref<{ name: string } | undefined>({ name: "a" });
  let guard!: UnsavedGuard;
  // `onBeforeRouteLeave` only works inside a component that a router-view renders, as in a real app.
  const Screen = defineComponent({
    setup() {
      guard = useUnsavedGuard(open, () => model.value);
      return () => h("div");
    },
  });
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: Screen },
      { path: "/other", component: { render: () => null } },
    ],
  });
  await router.push("/");
  const w = mountAttached(defineComponent({ render: () => h(RouterView) }), { global: { plugins: [router] } });
  await flushPromises();
  return { guard, open, model, router, w };
}

describe("useUnsavedGuard", () => {
  it("is never dirty while closed, whatever the model does", async () => {
    const { guard, model } = await guarded(false);
    model.value = { name: "changed" };
    await nextTick();
    expect(guard.dirty.value).toBe(false);
  });

  it("takes a fresh snapshot each time the dialog opens", async () => {
    const { guard, open, model } = await guarded();
    model.value = { name: "b" };
    guard.requestClose();
    guard.discard();
    expect(open.value).toBe(false);
    await flushPromises();
    model.value = { name: "c" };
    open.value = true;
    await flushPromises();
    expect(guard.dirty.value).toBe(false);
    model.value = { name: "d" };
    await nextTick();
    expect(guard.dirty.value).toBe(true);
  });

  it("opens through update(true) and closes a clean form through update(false)", async () => {
    const { guard, open } = await guarded(false);
    guard.update(true);
    expect(open.value).toBe(true);
    await flushPromises();
    guard.update(false);
    expect(open.value).toBe(false);
  });

  it("asks instead of closing a dirty form through update(false)", async () => {
    const { guard, open, model } = await guarded();
    model.value = { name: "b" };
    await nextTick();
    guard.update(false);
    expect(open.value).toBe(true);
    expect(guard.confirming.value).toBe(true);
  });

  it("keepEditing hides the question and leaves the form dirty and open", async () => {
    const { guard, open, model } = await guarded();
    model.value = { name: "b" };
    await nextTick();
    guard.requestClose();
    guard.keepEditing();
    expect(guard.confirming.value).toBe(false);
    expect(open.value).toBe(true);
    expect(guard.dirty.value).toBe(true);
  });

  it("is clean again when the user types the old value back", async () => {
    const { guard, model } = await guarded();
    model.value = { name: "b" };
    await nextTick();
    model.value = { name: "a" };
    await nextTick();
    expect(guard.dirty.value).toBe(false);
  });

  it("copes with a model that has no JSON form", async () => {
    const { guard, model } = await guarded();
    model.value = undefined;
    await nextTick();
    expect(guard.dirty.value).toBe(true);
    guard.rebase();
    expect(guard.dirty.value).toBe(false);
  });

  it("blocks a route change while dirty and asks", async () => {
    const { guard, model, router } = await guarded();
    model.value = { name: "b" };
    await nextTick();
    await router.push("/other");
    expect(router.currentRoute.value.path).toBe("/");
    expect(guard.confirming.value).toBe(true);
  });

  it("lets a route change through when clean, and after Discard", async () => {
    const { guard, model, router } = await guarded();
    await router.push("/other");
    expect(router.currentRoute.value.path).toBe("/other");
    await router.push("/");
    model.value = { name: "b" };
    await nextTick();
    guard.requestClose();
    guard.discard();
    await router.push("/other");
    expect(router.currentRoute.value.path).toBe("/other");
  });

  it("stops warning about the tab close after it unmounts", async () => {
    const { model, w } = await guarded();
    model.value = { name: "b" };
    await nextTick();
    w.unmount();
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
