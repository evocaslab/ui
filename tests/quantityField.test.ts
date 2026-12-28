import { mount as tmount } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiQuantityField } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const mount = (props: Record<string, unknown> = {}) =>
  mountAttached(UiQuantityField, { props: { label: "Flour", unit: "g", ...props }, global: { plugins: [vuetify()] } });

const models = (wrapper: ReturnType<typeof mount>) => wrapper.emitted("update:modelValue")?.map((call) => call[0]);
const invalids = (wrapper: ReturnType<typeof mount>) => wrapper.emitted("update:invalid")?.map((call) => call[0]);

describe("UiQuantityField", () => {
  it("accepts a comma or a dot and emits integer thousandths", async () => {
    const wrapper = mount();
    const input = wrapper.get("input");
    expect(input.attributes("inputmode")).toBe("decimal");
    await input.setValue("1,5");
    await input.setValue("0.25");
    expect(models(wrapper)).toEqual([1500, 250]);
  });

  it("allows empty and emits null", async () => {
    const wrapper = mount({ modelValue: 1000 });
    await wrapper.get("input").setValue("");
    expect(models(wrapper)).toEqual([null]);
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });

  it("shows the model as text and follows outside changes", async () => {
    const wrapper = tmount(UiQuantityField, {
      props: { label: "Flour", modelValue: 1500, separator: "," },
      global: { plugins: [vuetify()] },
    });
    expect(wrapper.get("input").element.value).toBe("1,5");
    await wrapper.setProps({ modelValue: 2000 });
    expect(wrapper.get("input").element.value).toBe("2");
    wrapper.unmount();
  });

  it("steps by 50 for grams and 1 for pieces, never below 0", async () => {
    const grams = mount({ modelValue: 100_000 });
    await grams.get('button[aria-label="Increase"]').trigger("click");
    expect(models(grams)).toEqual([150_000]);
    expect(grams.get("input").element.value).toBe("150");
    cleanup();
    const pieces = mount({ unit: "pcs", modelValue: 500 });
    await pieces.get('button[aria-label="Decrease"]').trigger("click");
    expect(models(pieces)).toEqual([0]);
    cleanup();
    const empty = mount({ unit: "pcs" });
    await empty.get('button[aria-label="Increase"]').trigger("click");
    expect(models(empty)).toEqual([1000]);
  });

  it("tells a screen reader the new value after a button, and stays silent while typing", async () => {
    const wrapper = mount({ modelValue: 100_000 });
    const status = wrapper.get(".ui-sr[role=status]");
    await wrapper.get("input").setValue("120");
    expect(status.text()).toBe("");
    await wrapper.get('button[aria-label="Increase"]').trigger("click");
    expect(status.text()).toBe("Flour: 170 g");
  });

  it("names each button with its field, so two fields on a form differ", () => {
    const wrapper = mount();
    const nameOf = (label: string): string =>
      (wrapper.get(`button[aria-label="${label}"]`).attributes("aria-labelledby") ?? "")
        .split(" ")
        .map((id) => document.getElementById(id))
        .map((element) => element?.getAttribute("aria-label") ?? element?.textContent)
        .join(" ");
    expect(nameOf("Increase")).toBe("Increase Flour (g)");
    expect(nameOf("Decrease")).toBe("Decrease Flour (g)");
  });

  it("disabled turns off the input, both buttons and the Up and Down keys", async () => {
    const wrapper = mount({ modelValue: 1000, disabled: true });
    const input = wrapper.get("input");
    expect(input.attributes("disabled")).toBeDefined();
    for (const label of ["Decrease", "Increase"]) {
      const button = wrapper.get(`button[aria-label="${label}"]`);
      expect(button.attributes("disabled")).toBeDefined();
      // `trigger` skips a disabled element; a direct event checks the handler itself.
      button.element.dispatchEvent(new MouseEvent("click"));
    }
    input.element.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp" }));
    await wrapper.vm.$nextTick();
    expect(models(wrapper)).toBeUndefined();
    expect(input.element.value).toBe("1");
  });

  it("steps with the Up and Down keys", async () => {
    const wrapper = mount({ unit: "pcs", modelValue: 1000 });
    await wrapper.get("input").trigger("keydown", { key: "ArrowUp" });
    expect(models(wrapper)).toEqual([2000]);
  });

  it("marks text that is not a quantity as invalid and keeps the model", async () => {
    const wrapper = mount({ modelValue: 1000 });
    const input = wrapper.get("input");
    await input.setValue("abc");
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(wrapper.get(".ui-field__error").text()).toBe("Enter a number, for example 1.5");
    expect(models(wrapper)).toBeUndefined();
    expect(input.element.value).toBe("abc");
  });

  it("sets v-model:invalid while the text is not a quantity and keeps the model", async () => {
    const wrapper = mount({ modelValue: 1000 });
    const input = wrapper.get("input");
    await input.setValue("abc");
    expect(invalids(wrapper)).toEqual([true]);
    expect(models(wrapper)).toBeUndefined();
    await input.setValue("2,5");
    expect(invalids(wrapper)).toEqual([true, false]);
    expect(models(wrapper)).toEqual([2500]);
    await input.setValue("x");
    await input.setValue("");
    expect(invalids(wrapper)).toEqual([true, false, true, false]);
    expect(models(wrapper)).toEqual([2500, null]);
  });

  it("clears invalid when − writes 0 over invalid text at 0", async () => {
    const wrapper = mount({ unit: "pcs", modelValue: 0 });
    const input = wrapper.get("input");
    await input.setValue("abc");
    expect(invalids(wrapper)).toEqual([true]);
    await wrapper.get('button[aria-label="Decrease"]').trigger("click");
    expect(input.element.value).toBe("0");
    expect(invalids(wrapper)).toEqual([true, false]);
    expect(input.attributes("aria-invalid")).not.toBe("true");
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });

  it("clears invalid when + steps from invalid text", async () => {
    const wrapper = mount({ unit: "pcs", modelValue: 1000 });
    const input = wrapper.get("input");
    await input.setValue("1,2345");
    await wrapper.get('button[aria-label="Increase"]').trigger("click");
    expect(input.element.value).toBe("2");
    expect(models(wrapper)).toEqual([2000]);
    expect(invalids(wrapper)).toEqual([true, false]);
  });

  it("has no axe violations", async () => {
    const wrapper = mount({ hint: "Steps of 50" });
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await wrapper.get("input").setValue("abc");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});
