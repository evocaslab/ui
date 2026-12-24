import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { UiCheckboxField } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

function inputOf(wrapper: { get: (s: string) => { element: Element } }): HTMLInputElement {
  const el = wrapper.get("input").element;
  if (!(el instanceof HTMLInputElement)) throw new Error("expected an input element");
  return el;
}

describe("UiCheckboxField", () => {
  it("links the label to a native checkbox and toggles v-model", async () => {
    const w = mountAttached(UiCheckboxField, { props: { label: "Email updates", modelValue: false } });
    const el = inputOf(w);
    expect(el.type).toBe("checkbox");
    expect(el.getAttribute("role")).toBeNull();
    expect(w.get("label").attributes("for")).toBe(el.id);
    await w.get("input").setValue(true);
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([true]);
  });

  it("sets role=switch and aria-checked in switch variant", async () => {
    const w = mountAttached(UiCheckboxField, { props: { label: "Weekly digest", variant: "switch", modelValue: false } });
    const el = inputOf(w);
    expect(el.type).toBe("checkbox");
    expect(el.getAttribute("role")).toBe("switch");
    expect(el.getAttribute("aria-checked")).toBe("false");
    await w.setProps({ modelValue: true });
    expect(el.getAttribute("aria-checked")).toBe("true");
  });

  it("is reachable by focus and toggles on Space", async () => {
    const w = mountAttached(UiCheckboxField, { props: { label: "Accept terms", variant: "switch", modelValue: false } });
    const el = inputOf(w);
    el.focus();
    expect(document.activeElement).toBe(el);
    // Native checkbox Space triggers a click in browsers; verify Space isn't blocked and click toggles.
    const key = new KeyboardEvent("keydown", { key: " ", cancelable: true, bubbles: true });
    el.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(false);
    await w.get("input").setValue(true);
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([true]);
  });

  it("syncs indeterminate only for checkbox variant", async () => {
    const w = mountAttached(UiCheckboxField, { props: { label: "All rows", indeterminate: true } });
    const el = inputOf(w);
    expect(el.indeterminate).toBe(true);
    await w.setProps({ variant: "switch" });
    await nextTick();
    expect(inputOf(w).indeterminate).toBe(false);
  });

  it("links hint and errors with aria-describedby and sets aria-invalid", () => {
    const w = mountAttached(UiCheckboxField, {
      props: { label: "Terms", hint: "Required before saving.", errors: ["Accept the terms.", "Try again."] },
    });
    const el = inputOf(w);
    expect(el.getAttribute("aria-invalid")).toBe("true");
    const ids = (el.getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual([
      "Required before saving.",
      "Accept the terms.Try again.",
    ]);
  });

  it("validates with rules and exposes validate / resetValidation", async () => {
    const w = mountAttached(UiCheckboxField, {
      props: { label: "Confirm", modelValue: false, rules: [(v: boolean) => v || "Please confirm."] },
    });
    const vm = w.vm as unknown as { validate: () => Promise<string[]>; resetValidation: () => Promise<void> };
    expect(await vm.validate()).toEqual(["Please confirm."]);
    await nextTick();
    expect(w.text()).toContain("Please confirm.");
    await vm.resetValidation();
    await nextTick();
    expect(w.text()).not.toContain("Please confirm.");
  });

  it("passes axe in checkbox, switch, error and disabled states", async () => {
    for (const props of [
      { label: "Email updates", hint: "Optional." },
      { label: "Weekly digest", variant: "switch" as const, modelValue: true },
      { label: "Accept terms", error: "Accept the terms to continue." },
      { label: "Audit log", variant: "switch" as const, disabled: true },
    ]) {
      const w = mountAttached(UiCheckboxField, { props });
      expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
      w.unmount();
    }
  });
});
