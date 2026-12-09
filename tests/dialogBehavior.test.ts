// Keyboard, focus, drag and clean-up behavior of MovableDialog / DialogTitle (HQ practices/web-ux-dialogs-and-navigation.md).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { defineComponent, h, nextTick, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DialogTitle, MovableDialog } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

beforeEach(() => {
  // jsdom has no pointer capture; the drag handler asks for it.
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

function host(options: { expandable?: boolean; name?: string; onClose?: boolean } = {}) {
  const open = ref(false);
  const Host = defineComponent({
    setup() {
      return () => [
        h("button", { id: "opener", onClick: () => (open.value = true) }, "Open"),
        h(
          MovableDialog,
          {
            name: options.name ?? "behavior",
            expandable: options.expandable ?? true,
            modelValue: open.value,
            "onUpdate:modelValue": (value: boolean) => (open.value = value),
          },
          () =>
            h("div", { class: "v-card" }, [
              h(DialogTitle, options.onClose === false ? {} : { onClose: () => (open.value = false) }, () => "Title"),
              h("p", "Body"),
            ]),
        ),
      ];
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [vuetify()] } });
  const opener = document.querySelector<HTMLButtonElement>("#opener");
  if (opener === null) throw new Error("no opener");
  return { open, wrapper, opener };
}

const title = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>("[data-testid=dialog-title]");
  if (element === null) throw new Error("dialog is not open");
  return element;
};
const content = (): HTMLElement | null => document.querySelector<HTMLElement>(".v-overlay__content");

describe("MovableDialog focus and keyboard", () => {
  it("closes on Escape", async () => {
    const { open, opener } = host();
    opener.click();
    await flushPromises();
    expect(open.value).toBe(true);
    content()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await flushPromises();
    expect(open.value).toBe(false);
  });

  it("returns focus to the element that opened it", async () => {
    const { open, opener } = host();
    opener.focus();
    opener.click();
    await flushPromises();
    content()?.focus();
    open.value = false;
    await flushPromises();
    expect(document.activeElement).toBe(opener);
  });

  it("does not steal focus the user already moved elsewhere", async () => {
    const { open, opener } = host();
    const other = document.createElement("input");
    document.body.append(other);
    opener.focus();
    opener.click();
    await flushPromises();
    open.value = false;
    other.focus();
    await flushPromises();
    expect(document.activeElement).toBe(other);
  });

  it("leaves focus alone when the opener is gone", async () => {
    const { open, opener } = host();
    opener.focus();
    opener.click();
    await flushPromises();
    opener.remove();
    open.value = false;
    await expect(flushPromises()).resolves.not.toThrow();
  });
});

describe("DialogTitle", () => {
  it("has no close button unless onClose is given", async () => {
    const { opener } = host({ onClose: false });
    opener.click();
    await flushPromises();
    expect(document.querySelector("[data-testid=dialog-close]")).toBeNull();
  });

  it("closes through the close button", async () => {
    const { open, opener } = host();
    opener.click();
    await flushPromises();
    document.querySelector<HTMLButtonElement>("[data-testid=dialog-close]")?.click();
    expect(open.value).toBe(false);
  });

  it("expands on a double-click of the title and remembers it per dialog", async () => {
    const { open, opener, wrapper } = host({ name: "remembered" });
    opener.click();
    await flushPromises();
    title().dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await flushPromises();
    expect(content()?.closest(".v-dialog--fullscreen")).not.toBeNull();
    expect(localStorage.getItem("ui.dialog.fullscreen.remembered")).toBe("1");
    open.value = false;
    await flushPromises();
    wrapper.unmount();
    cleanup();
    const again = host({ name: "remembered" });
    again.opener.click();
    await flushPromises();
    expect(document.querySelector(".v-dialog--fullscreen")).not.toBeNull();
    const other = host({ name: "other" });
    other.opener.click();
    await flushPromises();
    expect(localStorage.getItem("ui.dialog.fullscreen.other")).toBeNull();
  });

  it("ignores a double-click on a control inside the title", async () => {
    const { opener } = host();
    opener.click();
    await flushPromises();
    document
      .querySelector("[data-testid=dialog-close]")
      ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await flushPromises();
    expect(document.querySelector(".v-dialog--fullscreen")).toBeNull();
  });

  it("has no full-screen button and no double-click expand when not expandable", async () => {
    const { opener } = host({ expandable: false });
    opener.click();
    await flushPromises();
    expect(document.querySelector("[data-testid=dialog-fullscreen]")).toBeNull();
    title().dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await flushPromises();
    expect(document.querySelector(".v-dialog--fullscreen")).toBeNull();
  });
});

describe("dragging the title", () => {
  const press = (target: Element, x: number, y: number) =>
    target.dispatchEvent(new MouseEvent("pointerdown", { clientX: x, clientY: y, button: 0, bubbles: true }));
  const move = (target: Element, x: number, y: number) =>
    target.dispatchEvent(new MouseEvent("pointermove", { clientX: x, clientY: y, bubbles: true }));

  it("moves the dialog by the pointer travel and resets when it opens again", async () => {
    const { open, opener } = host();
    opener.click();
    await flushPromises();
    press(title(), 100, 100);
    move(title(), 140, 120);
    await nextTick();
    expect(content()?.style.translate).toBe("40px 20px");
    open.value = false;
    await flushPromises();
    open.value = true;
    await flushPromises();
    expect(content()?.style.translate ?? "").toBe("");
  });

  it("treats a tiny wobble as a click, not a drag", async () => {
    const { opener } = host();
    opener.click();
    await flushPromises();
    press(title(), 100, 100);
    move(title(), 101, 101);
    await nextTick();
    expect(content()?.style.translate ?? "").toBe("");
  });

  it("does not start a drag from a button or with a secondary mouse button", async () => {
    const { opener } = host();
    opener.click();
    await flushPromises();
    const close = document.querySelector("[data-testid=dialog-close]");
    if (close === null) throw new Error("no close button");
    press(close, 100, 100);
    move(title(), 160, 160);
    title().dispatchEvent(new MouseEvent("pointerdown", { clientX: 100, clientY: 100, button: 2, bubbles: true }));
    move(title(), 200, 200);
    await nextTick();
    expect(content()?.style.translate ?? "").toBe("");
  });

  it("stops following the pointer after it is released", async () => {
    const { opener } = host();
    opener.click();
    await flushPromises();
    press(title(), 100, 100);
    move(title(), 130, 100);
    title().dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    move(title(), 300, 100);
    await nextTick();
    // CSS serializes `translate: 30px 0px` as "30px" (browsers and jsdom 31+).
    expect(content()?.style.translate).toBe("30px");
  });

  it("re-centres on a window resize", async () => {
    const { opener } = host();
    opener.click();
    await flushPromises();
    press(title(), 100, 100);
    move(title(), 140, 100);
    await nextTick();
    window.dispatchEvent(new Event("resize"));
    await nextTick();
    expect(content()?.style.translate ?? "").toBe("");
  });

  it("gives the open fullscreen tooltip an accessible name (axe aria-tooltip-name)", async () => {
    const { opener } = host();
    opener.click();
    await flushPromises();
    const toggle = document.querySelector<HTMLElement>("[data-testid=dialog-fullscreen]");
    toggle?.focus();
    toggle?.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    toggle?.dispatchEvent(new MouseEvent("mouseenter"));
    await new Promise((done) => setTimeout(done, 50));
    await flushPromises();
    const tip = document.querySelector<HTMLElement>("[role=tooltip]");
    expect(tip).not.toBeNull();
    expect(tip?.getAttribute("aria-label")).toBeTruthy();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("removes its resize listener when the dialog unmounts", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { wrapper } = host();
    wrapper.unmount();
    expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    remove.mockRestore();
  });
});
