import { flushPromises, mount } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { UiNativeConfirmDialog } from "../src";
import { installDialogStandIns } from "../src/testing";
import { axeOptions } from "./helpers";

let uninstall: () => void = () => undefined;
beforeEach(() => {
  uninstall = installDialogStandIns();
});
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  document.body.innerHTML = "";
  uninstall();
});

// Not the shared `mountAttached`: its wrapper is untyped, and these tests reopen the dialog with `setProps`.
const mountDialog = (props: Record<string, unknown>, slots: Record<string, string>) =>
  mount(UiNativeConfirmDialog, { attachTo: document.body, props: { modelValue: true, title: "Delete report?", ...props }, slots });
const mounted: ReturnType<typeof mountDialog>[] = [];

async function mountOpen(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  const wrapper = mountDialog(props, slots);
  mounted.push(wrapper);
  await flushPromises();
  return wrapper;
}

const dialog = (): HTMLDialogElement => {
  const found = document.querySelector("dialog");
  if (found === null) throw new Error("no dialog");
  return found;
};
const button = (kind: "cancel" | "confirm"): HTMLButtonElement => {
  const found = document.querySelector<HTMLButtonElement>(`.ui-nconfirm__${kind}`);
  if (found === null) throw new Error(`no ${kind} button`);
  return found;
};
const escape = (): boolean => dialog().dispatchEvent(new Event("cancel", { cancelable: true }));

describe("UiNativeConfirmDialog", () => {
  it("is a labelled, described dialog that passes axe, and names the target on the confirm button", async () => {
    await mountOpen({ message: "It cannot be restored.", target: "Report 12", confirmLabel: "Delete", destructive: true, error: "Refused." });
    expect(dialog().open).toBe(true);
    expect(document.getElementById(dialog().getAttribute("aria-labelledby") ?? "")?.textContent).toContain("Delete report?");
    expect(document.getElementById(dialog().getAttribute("aria-describedby") ?? "")?.textContent).toContain("It cannot be restored.");
    expect(button("confirm").getAttribute("aria-label")).toBe("Delete Report 12");
    expect(document.querySelector("[role=alert]")?.textContent).toBe("Refused.");
    expect((await axe.run(dialog(), axeOptions)).violations).toEqual([]);
  });

  it.each([
    ["a destructive", { destructive: true }, "cancel"],
    ["a warning", { warning: true }, "cancel"],
    ["a plain", {}, "confirm"],
  ] as const)("focuses the right button for %s question", async (_name, props, kind) => {
    await mountOpen(props);
    expect(document.activeElement).toBe(button(kind));
  });

  it("confirms and closes on submit, and on Ctrl+Enter", async () => {
    const wrapper = await mountOpen();
    button("confirm").click();
    await flushPromises();
    expect(wrapper.emitted("confirm")).toHaveLength(1);
    expect(wrapper.emitted("update:modelValue")).toEqual([[false]]);
    expect(dialog().open).toBe(false);

    await wrapper.setProps({ modelValue: true });
    dialog().querySelector("form")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
    expect(wrapper.emitted("confirm")).toHaveLength(2);
  });

  it("cancels on the Cancel button, on Escape and on a click on the backdrop, but not on a click inside", async () => {
    const wrapper = await mountOpen();
    button("cancel").click();
    expect(wrapper.emitted("cancel")).toHaveLength(1);

    await wrapper.setProps({ modelValue: true });
    escape();
    expect(wrapper.emitted("cancel")).toHaveLength(2);

    await wrapper.setProps({ modelValue: true });
    const form = dialog().querySelector("form");
    form?.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    form?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(wrapper.emitted("cancel")).toHaveLength(2);
    dialog().dispatchEvent(new Event("pointerdown", { bubbles: true }));
    dialog().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(wrapper.emitted("cancel")).toHaveLength(3);
  });

  it("answers no when the browser closes it by itself", async () => {
    const wrapper = await mountOpen();
    dialog().close();
    await flushPromises();
    expect(wrapper.emitted("cancel")).toHaveLength(1);
  });

  it("blocks every way to close while busy", async () => {
    const wrapper = await mountOpen({ busy: true });
    expect(button("cancel")?.getAttribute("aria-disabled")).toBe("true");
    expect(button("confirm")?.getAttribute("aria-disabled")).toBe("true");
    expect(escape()).toBe(false);
    dialog().dispatchEvent(new Event("pointerdown", { bubbles: true }));
    dialog().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(wrapper.emitted("cancel")).toBeUndefined();
    expect(dialog().open).toBe(true);
  });

  it("puts the focus on a field that asks for it, before either answer", async () => {
    await mountOpen({ destructive: true }, { default: '<label>Reason <input data-autofocus></label>' });
    expect(document.activeElement).toBe(dialog().querySelector("input"));
  });

  it("gives the confirm button the focus back when the work fails", async () => {
    const wrapper = await mountOpen({ closeOnConfirm: false });
    button("confirm").focus();
    await wrapper.setProps({ busy: true });
    // A browser drops the focus of a button that becomes disabled; jsdom does not.
    button("confirm").blur();
    await wrapper.setProps({ busy: false, error: "No connection" });
    await flushPromises();
    expect(document.activeElement).toBe(button("confirm"));
  });

  it("draws a spinner on the busy confirm button, slower under reduced motion", () => {
    const css = readFileSync(`${process.cwd()}/src/nativeConfirm.css`, "utf8");
    expect(css).toMatch(/__confirm\[aria-busy\]::before \{[^}]*animation: ui-nconfirm-spin/u);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.ui-nconfirm__actions \.ui-nconfirm__confirm\[aria-busy\]::before/u);
  });

  it("stays open after confirm with closeOnConfirm false", async () => {
    const wrapper = await mountOpen({ closeOnConfirm: false });
    button("confirm").click();
    expect(wrapper.emitted("confirm")).toHaveLength(1);
    expect(dialog().open).toBe(true);
  });

  it("gives the focus back to the opener when it is unmounted while open, without a cancel", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const wrapper = await mountOpen({ destructive: true }, { alt: '<button type="button" class="ui-btn">Third</button>' });
    wrapper.unmount();
    expect(document.activeElement).toBe(opener);
    expect(wrapper.emitted("cancel")).toBeUndefined();
  });
});
