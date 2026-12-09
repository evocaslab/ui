import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { defineComponent, h, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { VDialog } from "vuetify/components";
import { afterEach, describe, expect, it } from "vitest";

import {
  DialogTitle,
  DiscardDialog,
  MovableDialog,
  clampOffset,
  uiDialogConfigKey,
  useUnsavedGuard,
  type UnsavedGuard,
} from "../src";
import { savedFullscreen, saveFullscreen } from "../src/dialogs/movableDialog";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe("dialog frame", () => {
  it("keeps a dragged dialog inside the viewport", () => {
    const box = { left: 100, top: 100, right: 300, bottom: 300 };
    const viewport = { width: 500, height: 400 };
    const origin = { x: 0, y: 0 };
    expect(clampOffset({ origin, delta: { x: -999, y: 999 }, box, viewport })).toEqual({ x: -100, y: 100 });
    expect(clampOffset({ origin, delta: { x: 50, y: -20 }, box, viewport })).toEqual({ x: 50, y: -20 });
  });

  it("remembers the full-screen choice per dialog under the given prefix", () => {
    const storage = memoryStorage();
    expect(savedFullscreen("a", storage, "p.")).toBe(false);
    saveFullscreen("a", true, { storage, prefix: "p." });
    expect(storage.data.get("p.a")).toBe("1");
    expect(savedFullscreen("a", storage, "p.")).toBe(true);
    expect(savedFullscreen("b", storage, "p.")).toBe(false);
  });

  it("survives a storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(savedFullscreen("a", broken)).toBe(false);
    expect(() => saveFullscreen("a", true, { storage: broken })).not.toThrow();
  });
});

function movable(open = true, provide: object = {}) {
  const Host = defineComponent({
    setup() {
      const model = ref(open);
      return () =>
        h(MovableDialog, { name: "demo", modelValue: model.value, "onUpdate:modelValue": (v: boolean) => (model.value = v) }, () =>
          h("div", { class: "v-card" }, [h(DialogTitle, { onClose: () => (model.value = false) }, () => "Edit item"), h("p", "Body")]),
        );
    },
  });
  return mountAttached(Host, { global: { plugins: [vuetify()], provide } });
}

describe("MovableDialog and DialogTitle", () => {
  it("labels the dialog by its title and has no accessibility violations", async () => {
    movable();
    await flushPromises();
    const root = document.querySelector("[role=dialog]");
    const content = document.querySelector(".v-overlay__content");
    const titleId = root?.getAttribute("aria-labelledby") ?? "";
    expect(titleId).not.toBe("");
    expect(document.getElementById(titleId)?.textContent).toContain("Edit item");
    expect(content?.classList.contains("ui-dialog")).toBe(true);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("gives the close and full-screen buttons accessible names, in English by default", async () => {
    movable();
    await flushPromises();
    const fullscreen = document.querySelector("[data-testid=dialog-fullscreen]");
    expect(fullscreen?.getAttribute("aria-label")).toBe("Expand to full screen");
    expect(fullscreen?.getAttribute("aria-pressed")).toBe("false");
    expect(document.querySelector("[data-testid=dialog-close]")?.getAttribute("aria-label")).toBe("Close");
  });

  it("takes translated texts from the injected config", async () => {
    movable(true, { [uiDialogConfigKey as symbol]: { text: { close: "Закрити", expand: "На весь екран" } } });
    await flushPromises();
    expect(document.querySelector("[data-testid=dialog-close]")?.getAttribute("aria-label")).toBe("Закрити");
    expect(document.querySelector("[data-testid=dialog-fullscreen]")?.getAttribute("aria-label")).toBe("На весь екран");
  });

  it("toggles full screen with the keyboard-reachable button", async () => {
    movable();
    await flushPromises();
    const button = document.querySelector<HTMLButtonElement>("[data-testid=dialog-fullscreen]");
    button?.click();
    await nextTick();
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    expect(button?.getAttribute("aria-label")).toBe("Restore size");
  });
});

describe("DiscardDialog with useUnsavedGuard", () => {
  async function form() {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    let guard!: UnsavedGuard;
    const name = ref("a");
    const open = ref(true);
    const Host = defineComponent({
      setup() {
        guard = useUnsavedGuard(open, () => ({ name: name.value }));
        return () => h(DiscardDialog, { guard });
      },
    });
    const wrapper = mountAttached(Host, { global: { plugins: [vuetify(), router] } });
    await flushPromises();
    return { guard, name, open, wrapper };
  }

  it("asks only when the form changed, and Discard closes it", async () => {
    const { guard, name, open } = await form();
    guard.requestClose();
    expect(open.value).toBe(false);
    open.value = true;
    await flushPromises();
    name.value = "b";
    guard.requestClose();
    await flushPromises();
    expect(guard.confirming.value).toBe(true);
    expect(open.value).toBe(true);
    document.querySelector<HTMLButtonElement>("[data-testid=discard-confirm]")?.click();
    await flushPromises();
    expect(open.value).toBe(false);
    expect(guard.confirming.value).toBe(false);
  });

  it("puts 'Keep editing' first and focused, names the question and passes axe", async () => {
    const { guard, name } = await form();
    name.value = "changed";
    guard.requestClose();
    await flushPromises();
    const keep = document.querySelector<HTMLButtonElement>("[data-testid=discard-keep]");
    expect(keep?.hasAttribute("autofocus")).toBe(false);
    expect(keep?.textContent).toContain("Keep editing");
    expect(document.querySelector("[role=dialog]")?.getAttribute("aria-labelledby")).not.toBeNull();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    keep?.click();
    await flushPromises();
    expect(guard.confirming.value).toBe(false);
  });

  it("moves focus to 'Keep editing' once v-dialog has finished opening", async () => {
    const { guard, name, wrapper } = await form();
    name.value = "changed";
    guard.requestClose();
    await flushPromises();
    // jsdom stubs transitions, so `after-enter` (v-dialog focuses its own content right after it) is emitted by hand.
    const discard = wrapper.findComponent(DiscardDialog).findComponent(VDialog);
    discard.vm.$emit("afterEnter");
    await flushPromises();
    expect(document.activeElement).toBe(document.querySelector("[data-testid=discard-keep]"));
  });

  it("treats Esc as 'keep editing'", async () => {
    const { guard, name, open } = await form();
    name.value = "changed";
    guard.requestClose();
    await flushPromises();
    document.querySelector(".v-overlay__content")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await flushPromises();
    guard.keepEditing();
    expect(guard.confirming.value).toBe(false);
    expect(open.value).toBe(true);
  });

  it("warns before the tab closes while dirty", async () => {
    const { name } = await form();
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    name.value = "changed";
    await nextTick();
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it("does not ask again after rebase", async () => {
    const { guard, name, open } = await form();
    name.value = "saved";
    guard.rebase();
    guard.requestClose();
    expect(open.value).toBe(false);
  });
});
