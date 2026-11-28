// useScrollLock, useBusy, useNativeDialog and the dialog stand-ins of `@evocaslab/ui/testing`.
import axe from "axe-core";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { defineComponent, effectScope, h, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { createBusy, useBusy, useNativeDialog, useScrollLock, type NativeDialogOptions } from "../src";
import { installDialogStandIns } from "../src/testing";
import { axeOptions, cleanup, mountAttached } from "./helpers";

function setClientWidth(width: number): void {
  Object.defineProperty(document.documentElement, "clientWidth", { value: width, configurable: true });
}

describe("useScrollLock", () => {
  afterEach(() => {
    Reflect.deleteProperty(document.documentElement, "clientWidth");
    document.documentElement.removeAttribute("style");
    document.body.removeAttribute("style");
  });

  it("locks the page, pads the body by the scrollbar width and restores the previous inline styles", () => {
    setClientWidth(window.innerWidth - 15);
    document.documentElement.style.overflow = "auto";
    document.body.style.paddingRight = "4px";
    const lock = useScrollLock();
    lock.lock();
    expect(lock.locked.value).toBe(true);
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.paddingRight).toBe("19px");
    lock.unlock();
    expect(lock.locked.value).toBe(false);
    expect(document.documentElement.style.overflow).toBe("auto");
    expect(document.body.style.paddingRight).toBe("4px");
  });

  it("does not pad when there is no scrollbar to measure", () => {
    const lock = useScrollLock();
    lock.lock();
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.paddingRight).toBe("");
    lock.unlock();
  });

  it("unlocks only when the last of nested holders lets go, and counts a holder once", () => {
    const outer = useScrollLock();
    const inner = useScrollLock();
    outer.lock();
    outer.lock();
    inner.lock();
    outer.unlock();
    expect(document.documentElement.style.overflow).toBe("hidden");
    inner.unlock();
    expect(document.documentElement.style.overflow).toBe("");
    inner.unlock();
    outer.lock();
    expect(document.documentElement.style.overflow).toBe("hidden");
    outer.unlock();
  });

  it("follows a flag and lets go with its scope", async () => {
    const flag = ref(false);
    const scope = effectScope();
    const lock = scope.run(() => useScrollLock(flag));
    expect(lock?.locked.value).toBe(false);
    flag.value = true;
    await nextTick();
    expect(document.documentElement.style.overflow).toBe("hidden");
    scope.stop();
    expect(document.documentElement.style.overflow).toBe("");
  });
});

describe("useBusy", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not show work faster than the delay", () => {
    vi.useFakeTimers();
    const busy = createBusy({ delay: 300, minHold: 500 });
    const end = busy.start();
    expect(busy.pending.value).toBe(1);
    vi.advanceTimersByTime(299);
    end();
    vi.advanceTimersByTime(1000);
    expect(busy.busy.value).toBe(false);
    expect(busy.pending.value).toBe(0);
  });

  it("shows after the delay and holds at least the minimum once shown", () => {
    vi.useFakeTimers();
    const busy = createBusy({ delay: 300, minHold: 500 });
    const end = busy.start();
    vi.advanceTimersByTime(300);
    expect(busy.busy.value).toBe(true);
    vi.advanceTimersByTime(100);
    end();
    expect(busy.busy.value).toBe(true);
    vi.advanceTimersByTime(399);
    expect(busy.busy.value).toBe(true);
    vi.advanceTimersByTime(1);
    expect(busy.busy.value).toBe(false);
  });

  it("hides at once when the work outlived the minimum hold", () => {
    vi.useFakeTimers();
    const busy = createBusy({ delay: 0, minHold: 500 });
    busy.start();
    expect(busy.busy.value).toBe(true);
    vi.advanceTimersByTime(800);
    busy.stop();
    expect(busy.busy.value).toBe(false);
  });

  it("counts nested work and stays shown until the last ends; new work during the hold keeps it on", () => {
    vi.useFakeTimers();
    const busy = createBusy({ delay: 100, minHold: 500 });
    const first = busy.start();
    const second = busy.start();
    vi.advanceTimersByTime(100);
    first();
    first();
    expect(busy.pending.value).toBe(1);
    second();
    vi.advanceTimersByTime(200);
    const third = busy.start();
    vi.advanceTimersByTime(1000);
    expect(busy.busy.value).toBe(true);
    third();
    expect(busy.busy.value).toBe(false);
    busy.stop();
    expect(busy.pending.value).toBe(0);
  });

  it("tracks a promise until it settles, rejected ones too", async () => {
    vi.useFakeTimers();
    const busy = createBusy({ delay: 0, minHold: 0 });
    let fail!: (reason: Error) => void;
    const work = busy.track(
      new Promise<number>((_, reject) => {
        fail = reject;
      }),
    );
    expect(busy.busy.value).toBe(true);
    fail(new Error("down"));
    await expect(work).rejects.toThrow("down");
    expect(busy.busy.value).toBe(false);
    expect(await busy.track(Promise.resolve(7))).toBe(7);
  });

  it("counts a route navigation, a lazy page chunk included, until it ends, fails or is replaced", async () => {
    const busy = createBusy({ delay: 0, minHold: 0 });
    let loaded!: () => void;
    const lazy = new Promise<void>((resolve) => {
      loaded = resolve;
    });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", component: { render: () => null } },
        { path: "/slow", component: async () => lazy.then(() => ({ render: () => null })) },
        { path: "/broken", component: async () => Promise.reject(new Error("chunk")) },
      ],
    });
    const remove = busy.trackRouter(router);
    await router.push("/");
    expect(busy.pending.value).toBe(0);
    const slow = router.push("/slow");
    await flushPromises();
    expect(busy.busy.value).toBe(true);
    expect(busy.pending.value).toBe(1);
    // A second navigation replaces the first: the first is counted out, so nothing stays in flight for its chunk.
    await router.push("/");
    expect(busy.pending.value).toBe(0);
    loaded();
    await slow;
    expect(busy.pending.value).toBe(0);
    expect(busy.busy.value).toBe(false);
    await expect(router.push("/broken")).rejects.toThrow("chunk");
    expect(busy.pending.value).toBe(0);
    remove();
    await router.push("/slow");
    expect(busy.pending.value).toBe(0);
  });

  it("is one counter for the page", () => {
    expect(useBusy()).toBe(useBusy());
  });
});

describe("useNativeDialog", () => {
  let uninstall: () => void = () => undefined;
  beforeAll(() => {
    uninstall = installDialogStandIns();
  });
  afterAll(() => {
    uninstall();
  });
  afterEach(cleanup);

  function mountDialog(open = ref(false), options: NativeDialogOptions = {}) {
    let api!: ReturnType<typeof useNativeDialog>;
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          const element = ref<HTMLDialogElement | null>(null);
          api = useNativeDialog(element, open, options);
          return () => [
            h("button", { type: "button", id: "opener", onClick: api.show }, "Open"),
            h("dialog", { ref: element, "aria-labelledby": "title" }, [
              h("h2", { id: "title" }, "Title"),
              h("form", { method: "dialog" }, [h("button", { type: "button", onClick: () => api.close("ok") }, "OK")]),
            ]),
          ];
        },
      }),
    );
    return { wrapper, api, open, dialog: () => wrapper.get("dialog").element as HTMLDialogElement };
  }

  it("opens with showModal from the flag, moves focus in, locks scroll and passes axe", async () => {
    const { wrapper, api, dialog } = mountDialog();
    expect(dialog().open).toBe(false);
    (wrapper.get("#opener").element as HTMLButtonElement).focus();
    await wrapper.get("#opener").trigger("click");
    await nextTick();
    expect(dialog().open).toBe(true);
    expect(api.isTop.value).toBe(true);
    expect(document.activeElement?.textContent).toBe("OK");
    expect(document.documentElement.style.overflow).toBe("hidden");
    const results = await axe.run(wrapper.element.parentElement ?? document.body, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("closes with Escape and sets the flag back", async () => {
    const open = ref(true);
    const { dialog } = mountDialog(open);
    await nextTick();
    expect(dialog().open).toBe(true);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(dialog().open).toBe(false);
    expect(open.value).toBe(false);
    await nextTick();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("keeps the dialog open when the owner cancels the cancel event", async () => {
    const { dialog, open } = mountDialog(ref(true));
    await nextTick();
    dialog().addEventListener("cancel", (event) => {
      event.preventDefault();
    });
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(dialog().open).toBe(true);
    expect(open.value).toBe(true);
  });

  it("follows the v-model flag both ways and keeps the close value", async () => {
    const { wrapper, api, open, dialog } = mountDialog(ref(true));
    await nextTick();
    open.value = false;
    await nextTick();
    expect(dialog().open).toBe(false);
    open.value = true;
    await nextTick();
    await wrapper.get("form button").trigger("click");
    expect(dialog().open).toBe(false);
    expect(open.value).toBe(false);
    expect(api.returnValue.value).toBe("ok");
  });

  it("returns focus to the opener when the dialog closes", async () => {
    const { wrapper, dialog } = mountDialog();
    const opener = wrapper.get("#opener").element as HTMLButtonElement;
    opener.focus();
    await wrapper.get("#opener").trigger("click");
    await nextTick();
    expect(document.activeElement?.textContent).toBe("OK");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it("is open by default to Escape and sets no closedby", async () => {
    const { dialog } = mountDialog(ref(true));
    await nextTick();
    expect(dialog().hasAttribute("closedby")).toBe(false);
    const cancel = new Event("cancel", { cancelable: true });
    dialog().dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(false);
  });

  it("persistent keeps it open on Escape and a backdrop click, and an explicit close still closes", async () => {
    const persistent = ref(true);
    const { wrapper, dialog, open } = mountDialog(ref(true), { persistent });
    await nextTick();
    expect(dialog().getAttribute("closedby")).toBe("none");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(dialog().open).toBe(true);
    // A browser without `closedby` still fires cancel on Escape: it is cancelled.
    const cancel = new Event("cancel", { cancelable: true });
    dialog().dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    // A click on the backdrop lands on the dialog element itself.
    await wrapper.get("dialog").trigger("click");
    expect(dialog().open).toBe(true);
    expect(open.value).toBe(true);
    await wrapper.get("form button").trigger("click");
    expect(dialog().open).toBe(false);
    expect(open.value).toBe(false);
  });

  it("persistent as a ref can be turned off, and puts the owner's closedby back", async () => {
    const persistent = ref(true);
    const { dialog } = mountDialog(ref(true), { persistent });
    await nextTick();
    persistent.value = false;
    expect(dialog().hasAttribute("closedby")).toBe(false);
    dialog().setAttribute("closedby", "any");
    persistent.value = true;
    expect(dialog().getAttribute("closedby")).toBe("none");
    persistent.value = false;
    expect(dialog().getAttribute("closedby")).toBe("any");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(dialog().open).toBe(false);
  });
});

describe("installDialogStandIns", () => {
  it("adds showModal and close only while installed, and refuses a detached dialog", () => {
    const uninstall = installDialogStandIns();
    const detached = document.createElement("dialog");
    expect(() => {
      detached.showModal();
    }).toThrow(DOMException);
    uninstall();
    expect(typeof HTMLDialogElement.prototype.showModal).toBe("undefined");
  });

  it("close returns focus to the element focused before showModal", () => {
    const uninstall = installDialogStandIns();
    const opener = document.createElement("button");
    const dialog = document.createElement("dialog");
    dialog.append(document.createElement("button"));
    document.body.append(opener, dialog);
    try {
      opener.focus();
      dialog.showModal();
      expect(document.activeElement).not.toBe(opener);
      dialog.close();
      expect(document.activeElement).toBe(opener);
    } finally {
      opener.remove();
      dialog.remove();
      uninstall();
    }
  });
});
