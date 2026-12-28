import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import { VForm } from "vuetify/components";

import { UiNumberField } from "../src";
import { formatNumber, parseNumber, stepNumber } from "../src/forms/number";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const mount = (props: Record<string, unknown> = {}) =>
  mountAttached(UiNumberField, { props: { label: "Guests", ...props }, global: { plugins: [vuetify()] } });

const models = (wrapper: ReturnType<typeof mount>) => wrapper.emitted("update:modelValue")?.map((call) => call[0]);
const invalids = (wrapper: ReturnType<typeof mount>) => wrapper.emitted("update:invalid")?.map((call) => call[0]);
const key = (wrapper: ReturnType<typeof mount>, name: string) => wrapper.get("input").trigger("keydown", { key: name });

describe("number text", () => {
  it("parses a comma or a dot, and refuses the rest", () => {
    expect(parseNumber(" 1,50 ")).toEqual({ kind: "ok", value: 1.5, places: 1 });
    expect(parseNumber("-.5")).toEqual({ kind: "ok", value: -0.5, places: 1 });
    expect(parseNumber("")).toEqual({ kind: "empty" });
    for (const text of ["1e3", "1 000", "abc", "-", "1..2", "99999999999999999"]) expect(parseNumber(text)).toEqual({ kind: "invalid" });
  });

  it("writes no exponent and steps without drift", () => {
    expect(formatNumber(1e-7)).toBe("0.0000001");
    expect(formatNumber(2.5, ",")).toBe("2,5");
    expect(stepNumber(0.1, 2, { step: 0.1 })).toBe(0.3);
    expect(stepNumber(9, 1, { step: 5, max: 10 })).toBe(10);
    expect(stepNumber(null, -1, { step: 1, min: 0 })).toBe(0);
  });
});

describe("UiNumberField", () => {
  it("is a labelled spinbutton with a numeric model", async () => {
    const wrapper = mount({ modelValue: 2, min: 0, max: 10, decimals: 0 });
    const input = wrapper.get("input");
    expect(wrapper.get("label").attributes("for")).toBe(input.element.id);
    expect(input.attributes()).toMatchObject({ role: "spinbutton", inputmode: "numeric", "aria-valuenow": "2", "aria-valuemin": "0", "aria-valuemax": "10" });
    await input.setValue("7");
    await input.setValue("");
    expect(models(wrapper)).toEqual([7, null]);
    const next: Record<string, unknown> = { modelValue: 4 };
    await wrapper.setProps(next);
    expect(input.element.value).toBe("4");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("keeps the model and says why for text out of range or with too many decimals", async () => {
    const wrapper = mount({ modelValue: 3, min: 1, max: 10, decimals: 1 });
    const input = wrapper.get("input");
    for (const [text, message] of [
      ["0", "Must be 1 or more"],
      ["11", "Must be 10 or less"],
      ["1.25", "No more than 1 decimal places"],
      ["x", "Enter a number, for example 1.5"],
    ] as const) {
      await input.setValue(text);
      await flushPromises();
      expect(wrapper.get(".ui-field__error").text()).toBe(message);
      expect(input.attributes("aria-invalid")).toBe("true");
    }
    expect(models(wrapper)).toBeUndefined();
    expect(invalids(wrapper)).toEqual([true]);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await input.setValue("2,5");
    await flushPromises();
    expect(models(wrapper)).toEqual([2.5]);
    expect(invalids(wrapper)).toEqual([true, false]);
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
    cleanup();
    const whole = mount({ decimals: 0 });
    await whole.get("input").setValue("1.5");
    await flushPromises();
    expect(whole.get(".ui-field__error").text()).toBe("Enter a whole number");
  });

  it("steps with the keys and buttons and stays inside min and max", async () => {
    const wrapper = mount({ modelValue: 5, min: 0, max: 20, step: 2 });
    await key(wrapper, "ArrowUp");
    await key(wrapper, "ArrowDown");
    await key(wrapper, "PageUp");
    await key(wrapper, "Home");
    await key(wrapper, "End");
    expect(models(wrapper)).toEqual([7, 5, 20, 0, 20]);
    const up = wrapper.get('button[aria-label="Increase"]');
    expect(up.attributes("aria-disabled")).toBe("true");
    await wrapper.get('button[aria-label="Decrease"]').trigger("click");
    expect(models(wrapper)?.at(-1)).toBe(18);
    expect(up.attributes("aria-disabled")).toBeUndefined();
  });

  it("disabled and readonly do not step; steppers=false leaves the buttons out", async () => {
    for (const lock of ["disabled", "readonly"]) {
      const wrapper = mount({ modelValue: 1, [lock]: true });
      await key(wrapper, "ArrowUp");
      expect(models(wrapper)).toBeUndefined();
      cleanup();
    }
    const bare = mount({ steppers: false, density: "compact", hideLabel: true });
    expect(bare.findAll("button")).toHaveLength(0);
    expect(bare.get(".ui-field").classes()).toEqual(expect.arrayContaining(["ui-field--compact", "ui-field--nolabel"]));
  });

  it("joins a Vuetify form: rules and bad text fail validate()", async () => {
    const element = ref<InstanceType<typeof VForm> | null>(null);
    const model = ref<number | null>(null);
    const Host = defineComponent(() => () =>
      h(VForm, { ref: element }, {
        default: () =>
          h(UiNumberField, {
            label: "Guests",
            modelValue: model.value,
            rules: [(value: number | null) => value !== null || "Required"],
            "onUpdate:modelValue": (value: number | null) => {
              model.value = value;
            },
          }),
      }),
    );
    const wrapper = mountAttached(Host, { global: { plugins: [vuetify()] } });
    const input = wrapper.get("input");
    const messages = async () => (await element.value?.validate())?.errors.flatMap((item) => item.errorMessages);
    expect(await messages()).toEqual(["Required"]);
    await input.setValue("4");
    await flushPromises();
    expect(await messages()).toEqual([]);
    await input.setValue("4x");
    await flushPromises();
    expect(await messages()).toEqual(["Enter a number, for example 1.5"]);
    element.value?.reset();
    await flushPromises();
    expect([input.element.value, model.value]).toEqual(["", null]);
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });
});

describe("UiNumberField, changes from outside", () => {
  it("a new model replaces text that was wrong", async () => {
    const wrapper = mount({ modelValue: 3, max: 10 });
    const input = wrapper.get("input");
    await input.setValue("x");
    const next: Record<string, unknown> = { modelValue: 8 };
    await wrapper.setProps(next);
    await flushPromises();
    expect(input.element.value).toBe("8");
    expect(input.attributes("aria-invalid")).toBeUndefined();
    expect(invalids(wrapper)?.at(-1)).toBe(false);
  });

  it.each(["Decrease", "Increase", "About Guests"])("validate-on blur runs when focus leaves from the %s button", async (name) => {
    const wrapper = mount({ rules: [(value: number | null) => value !== null || "Required"], validateOn: "blur", help: "How many come" });
    await flushPromises();
    const input = wrapper.get("input");
    await input.setValue("1");
    await input.setValue("");
    const button = wrapper.get(`button[aria-label="${name}"]`);
    input.element.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: button.element }));
    await flushPromises();
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
    button.element.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
    await flushPromises();
    expect(wrapper.get(".ui-field__error").text()).toBe("Required");
  });
});
