// Modal stack (Esc closes the top dialog only, focus returns down the stack) and the guards for page forms:
// router-agnostic leave hook, tab close, kept drafts (HQ practices/web-ux-dialogs-and-navigation.md).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { defineComponent, h, nextTick, ref, type Ref } from "vue";
import { createMemoryHistory, createRouter, RouterView, type Router } from "vue-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DialogTitle,
  DiscardDialog,
  MovableDialog,
  unsavedLeaveKey,
  useFormGuard,
  useModalStack,
  useUnsavedGuard,
  type FormGuard,
  type LeaveHandler,
  type UnsavedGuard,
} from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

function esc(target: Element | Document = document): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

describe("modal stack", () => {
  function stacked() {
    const first = ref(false);
    const second = ref(false);
    const Host = defineComponent({
      setup() {
        return () => [
          h("button", { id: "opener", onClick: () => (first.value = true) }, "Open"),
          h(
            MovableDialog,
            { name: "first", persistent: true, modelValue: first.value, "onUpdate:modelValue": (v: boolean) => (first.value = v) },
            () => h("div", { class: "v-card" }, [h("button", { id: "inner", onClick: () => (second.value = true) }, "Inner")]),
          ),
          h(
            MovableDialog,
            { name: "second", persistent: true, modelValue: second.value, "onUpdate:modelValue": (v: boolean) => (second.value = v) },
            () => h("div", { class: "v-card" }, [h("button", { id: "deep" }, "Deep")]),
          ),
        ];
      },
    });
    mountAttached(Host, { global: { plugins: [vuetify()] } });
    return { first, second };
  }

  it("Esc closes only the top dialog, one per press", async () => {
    const { first, second } = stacked();
    document.querySelector<HTMLButtonElement>("#opener")?.focus();
    first.value = true;
    await flushPromises();
    document.querySelector<HTMLButtonElement>("#inner")?.focus();
    second.value = true;
    await flushPromises();
    esc();
    await flushPromises();
    expect(second.value).toBe(false);
    expect(first.value).toBe(true);
    esc();
    await flushPromises();
    expect(first.value).toBe(false);
  });

  it("returns focus down the stack: to the element in the dialog below, then to the opener", async () => {
    const { first, second } = stacked();
    const opener = document.querySelector<HTMLButtonElement>("#opener");
    opener?.focus();
    first.value = true;
    await flushPromises();
    const inner = document.querySelector<HTMLButtonElement>("#inner");
    inner?.focus();
    second.value = true;
    await flushPromises();
    document.querySelector<HTMLButtonElement>("#deep")?.focus();
    second.value = false;
    await flushPromises();
    expect(document.activeElement).toBe(inner);
    first.value = false;
    await flushPromises();
    expect(document.activeElement).toBe(opener);
  });

  it("ignores Esc when no dialog is open and counts depth for hand-made modals", async () => {
    const open = ref(false);
    let depth!: () => number;
    let top!: () => boolean;
    mountAttached(
      defineComponent({
        setup() {
          const stack = useModalStack(open);
          depth = () => stack.depth.value;
          top = () => stack.isTop.value;
          return () => h("div");
        },
      }),
    );
    esc();
    expect(depth()).toBe(0);
    open.value = true;
    await nextTick();
    expect([depth(), top()]).toEqual([1, true]);
    open.value = false;
    await nextTick();
    expect([depth(), top()]).toEqual([0, false]);
  });

  it("makes the page behind an open modal inert and restores it when the last modal closes", async () => {
    const page = document.createElement("div");
    const overlays = document.createElement("div");
    overlays.className = "v-overlay-container";
    const already = document.createElement("div");
    already.setAttribute("inert", "");
    document.body.append(page, overlays, already);
    const open = ref(false);
    mountAttached(
      defineComponent({
        setup() {
          useModalStack(open);
          return () => h("div");
        },
      }),
    );
    open.value = true;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect([page.hasAttribute("inert"), overlays.hasAttribute("inert")]).toEqual([true, false]);
    open.value = false;
    await nextTick();
    expect([page.hasAttribute("inert"), already.hasAttribute("inert")]).toEqual([false, true]);
    page.remove();
    overlays.remove();
    already.remove();
  });

  it("keeps a hand-made aria-modal modal live, and the page beside it inert", async () => {
    const page = document.createElement("div");
    const handMade = document.createElement("div");
    handMade.setAttribute("role", "dialog");
    handMade.setAttribute("aria-modal", "true");
    const wrapped = document.createElement("div");
    const nested = document.createElement("div");
    nested.setAttribute("aria-modal", "true");
    const beside = document.createElement("div");
    wrapped.append(nested, beside);
    document.body.append(page, handMade, wrapped);
    const open = ref(false);
    mountAttached(
      defineComponent({
        setup() {
          useModalStack(open);
          return () => h("div");
        },
      }),
    );
    open.value = true;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect([page, handMade, wrapped, nested, beside].map((node) => node.hasAttribute("inert"))).toEqual([true, false, false, false, true]);
    open.value = false;
    await nextTick();
    for (const node of [page, handMade, wrapped]) node.remove();
  });

  it("leaves the scrim and the other overlays of an aria-modal v-dialog live", async () => {
    const overlays = document.createElement("div");
    overlays.className = "v-overlay-container";
    const scrim = document.createElement("div");
    const content = document.createElement("div");
    content.setAttribute("aria-modal", "true");
    const dialog = document.createElement("div");
    dialog.append(scrim, content);
    overlays.append(dialog);
    document.body.append(overlays);
    const open = ref(false);
    mountAttached(
      defineComponent({
        setup() {
          useModalStack(open);
          return () => h("div");
        },
      }),
    );
    open.value = true;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(scrim.hasAttribute("inert")).toBe(false);
    open.value = false;
    await nextTick();
    overlays.remove();
  });

  it("leaves a dialog that is not persistent to v-dialog's own Esc, which also closes it", async () => {
    const open = ref(true);
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(MovableDialog, { name: "plain", modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v) }, () =>
            h("div", { class: "v-card" }, "Body"),
          ),
      }),
      { global: { plugins: [vuetify()] } },
    );
    await flushPromises();
    esc();
    await flushPromises();
    expect(open.value).toBe(false);
  });

  it("asks through the guard when Esc is pressed in a persistent guarded dialog, over the dialog's own question", async () => {
    const open = ref(true);
    const text = ref("a");
    let guard!: UnsavedGuard;
    mountAttached(
      defineComponent({
        setup() {
          guard = useUnsavedGuard(open, () => text.value, { leave: false });
          return () => [
            h(
              MovableDialog,
              { name: "edit", persistent: true, modelValue: open.value, "onUpdate:modelValue": guard.update },
              () => h("div", { class: "v-card" }, [h(DialogTitle, {}, () => "Edit")]),
            ),
            h(DiscardDialog, { guard }),
          ];
        },
      }),
      { global: { plugins: [vuetify()] } },
    );
    await flushPromises();
    text.value = "b";
    await nextTick();
    esc();
    await flushPromises();
    expect(guard.confirming.value).toBe(true);
    expect(open.value).toBe(true);
    esc();
    await flushPromises();
    expect(guard.confirming.value).toBe(false);
    expect(open.value).toBe(true);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });
});

describe("useFormGuard", () => {
  async function page(options: { draftKey?: string; redact?: (model: unknown) => unknown } = {}) {
    const name = ref("a");
    let guard!: FormGuard;
    const Screen = defineComponent({
      setup() {
        guard = useFormGuard(() => ({ name: name.value }), options);
        return () => h(DiscardDialog, { guard });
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
    mountAttached(defineComponent({ render: () => h(RouterView) }), { global: { plugins: [vuetify(), router] } });
    await flushPromises();
    return { guard, name, router };
  }

  it("is clean until the first edit and again after rebase (saved)", async () => {
    const { guard, name } = await page();
    expect(guard.dirty.value).toBe(false);
    name.value = "b";
    await nextTick();
    expect(guard.dirty.value).toBe(true);
    guard.rebase();
    expect(guard.dirty.value).toBe(false);
  });

  it("blocks a route change while dirty, asks, and lets it go on after Discard", async () => {
    const { guard, name, router } = await page();
    name.value = "b";
    await nextTick();
    await router.push("/other");
    expect(router.currentRoute.value.path).toBe("/");
    await flushPromises();
    expect(guard.confirming.value).toBe(true);
    const confirm = document.querySelector<HTMLButtonElement>("[data-testid=discard-confirm]");
    expect(confirm).not.toBeNull();
    confirm?.click();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/other"));
  });

  it("stays on the page after 'Keep editing' and forgets the blocked change", async () => {
    const { guard, name, router } = await page();
    name.value = "b";
    await nextTick();
    await router.push("/other");
    guard.keepEditing();
    await flushPromises();
    expect(router.currentRoute.value.path).toBe("/");
    expect(guard.confirming.value).toBe(false);
  });

  it("does not block a clean page, nor a saved one", async () => {
    const { guard, name, router } = await page();
    name.value = "b";
    guard.rebase();
    await router.push("/other");
    expect(router.currentRoute.value.path).toBe("/other");
  });

  it("warns before the tab closes only while dirty", async () => {
    const { name } = await page();
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    name.value = "b";
    await nextTick();
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it("keeps a draft while dirty, restores it later, and drops it when saved", async () => {
    const { guard, name } = await page({ draftKey: "profile" });
    expect(guard.restoreDraft()).toBeUndefined();
    name.value = "typed";
    await flushPromises();
    expect(JSON.parse(localStorage.getItem("ui.draft.profile") ?? "null")).toMatchObject({ v: 1, data: { name: "typed" } });
    expect(guard.restoreDraft()).toEqual({ name: "typed" });
    guard.rebase();
    await flushPromises();
    expect(localStorage.getItem("ui.draft.profile")).toBeNull();
  });

  it("keeps only what redact returns", async () => {
    const { name } = await page({ draftKey: "profile", redact: (m) => ({ ...(m as object), name: "[removed]" }) });
    name.value = "secret";
    await flushPromises();
    expect(localStorage.getItem("ui.draft.profile")).not.toContain("secret");
    expect(localStorage.getItem("ui.draft.profile")).toContain("[removed]");
  });

  it("drops a draft older than 7 days when read", async () => {
    const old = Date.now() - 8 * 24 * 60 * 60 * 1000;
    localStorage.setItem("ui.draft.profile", JSON.stringify({ v: 1, at: old, data: { name: "stale" } }));
    const { guard } = await page({ draftKey: "profile" });
    expect(guard.restoreDraft()).toBeUndefined();
    expect(localStorage.getItem("ui.draft.profile")).toBeNull();
    localStorage.setItem("ui.draft.profile", JSON.stringify({ v: 1, at: Date.now() - 1000, data: { name: "fresh" } }));
    expect(guard.restoreDraft()).toEqual({ name: "fresh" });
  });

  it("ignores a draft of another version or a broken one", async () => {
    localStorage.setItem("ui.draft.profile", JSON.stringify({ v: 99, data: { name: "x" } }));
    const { guard } = await page({ draftKey: "profile" });
    expect(guard.restoreDraft()).toBeUndefined();
    localStorage.setItem("ui.draft.profile", "{not json");
    expect(guard.restoreDraft()).toBeUndefined();
  });
});

describe("router-agnostic leave hook", () => {
  it("uses the registrar the app provides when there is no vue-router", async () => {
    let handler!: LeaveHandler;
    const name = ref("a");
    let guard!: FormGuard;
    mountAttached(
      defineComponent({
        setup() {
          guard = useFormGuard(() => name.value);
          return () => h("div");
        },
      }),
      {
        global: {
          provide: {
            [unsavedLeaveKey as symbol]: (register: LeaveHandler) => {
              handler = register;
            },
          },
        },
      },
    );
    let resumed = 0;
    expect(handler(() => (resumed += 1))).toBe(true);
    name.value = "b";
    await nextTick();
    expect(handler(() => (resumed += 1))).toBe(false);
    expect(guard.confirming.value).toBe(true);
    guard.discard();
    expect(resumed).toBe(1);
  });

  it("works without any router and with leave: false", async () => {
    const name: Ref<string> = ref("a");
    let guard!: FormGuard;
    mountAttached(
      defineComponent({
        setup() {
          guard = useFormGuard(() => name.value);
          return () => h("div");
        },
      }),
    );
    name.value = "b";
    await nextTick();
    expect(guard.dirty.value).toBe(true);
  });
});
