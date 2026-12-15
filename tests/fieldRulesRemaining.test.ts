// Rules and v-form for the password, quantity, time and date-time fields, and `<v-form disabled|readonly>` for every shared
// field (B-261215-field-rules-remaining-fields). The mechanism is `useFieldRules` / `useFieldState`; see tests/fieldRules.test.ts.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import type { Component } from "vue";
import { VForm } from "vuetify/components";

import { UiColorField, UiDateField, UiDateTimeField, UiMultiSelectField, UiNumberField, UiPasswordField, UiQuantityField, UiSelectField, UiTextField, UiTimeField } from "../src";
import { cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

/** One field in a Vuetify form; `props` go to the field, `formProps` to the form. */
function inForm<T>(field: Component, initial: T, props: Record<string, unknown> = {}, formProps: Record<string, unknown> = {}) {
  const value = ref<T>(initial);
  const element = ref<InstanceType<typeof VForm> | null>(null);
  const state: { valid: boolean | null } = { valid: null };
  const Host = defineComponent(() => () =>
    h(
      VForm,
      {
        ref: element,
        ...formProps,
        "onUpdate:modelValue": (next: boolean | null) => {
          state.valid = next;
        },
      },
      {
        default: () =>
          h(field, {
            label: "Field",
            ...props,
            modelValue: value.value,
            "onUpdate:modelValue": (next: T) => {
              value.value = next;
            },
          }),
      },
    ),
  );
  const wrapper = mountAttached(Host, { global: { plugins: [vuetify()] } });
  const api = (): InstanceType<typeof VForm> => {
    if (element.value === null) throw new Error("no form");
    return element.value;
  };
  return { wrapper, value, state, api };
}

describe("rules and v-form on the remaining fields", () => {
  it("password: rules fail the form with the message, then pass", async () => {
    const { wrapper, state, api } = inForm(UiPasswordField, "", { rules: [(value: string) => value.length >= 8 || "Too short"] });
    await flushPromises();
    expect(state.valid).toBeNull();
    const result = await api().validate();
    await flushPromises();
    expect(result.valid).toBe(false);
    expect(result.errors[0]?.errorMessages).toEqual(["Too short"]);
    expect(wrapper.get(".ui-field__error").text()).toBe("Too short");
    await wrapper.get("input").setValue("longenough");
    await flushPromises();
    expect(state.valid).toBe(true);
  });

  it("quantity: rules get the model, text that is no quantity fails the form too", async () => {
    const positive = (value: number | null): boolean | string => (value !== null && value > 0) || "Enter an amount";
    const { wrapper, value, state, api } = inForm<number | null>(UiQuantityField, null, { rules: [positive] });
    await flushPromises();
    expect((await api().validate()).valid).toBe(false);
    await flushPromises();
    expect(wrapper.get(".ui-field__error").text()).toBe("Enter an amount");
    await wrapper.get("input").setValue("1,5");
    await flushPromises();
    expect(value.value).toBe(1500);
    expect(state.valid).toBe(true);
    await wrapper.get("input").setValue("abc");
    await flushPromises();
    expect(state.valid).toBe(false);
    expect((await api().validate()).valid).toBe(false);
    await api().reset();
    await flushPromises();
    expect(value.value).toBeNull();
    expect(wrapper.get("input").element.value).toBe("");
  });

  it("time: rules get HH:mm, typed text that is no time fails the form", async () => {
    const { wrapper, value, state, api } = inForm(UiTimeField, "", { rules: [(text: string) => text !== "" || "Required"] });
    await flushPromises();
    expect((await api().validate()).valid).toBe(false);
    expect(wrapper.get(".ui-field__error").text()).toBe("Required");
    await wrapper.get("input").setValue("9:30 pm");
    await wrapper.get("input").trigger("change");
    await flushPromises();
    expect(value.value).toBe("21:30");
    expect(state.valid).toBe(true);
    await wrapper.get("input").setValue("nonsense");
    await wrapper.get("input").trigger("change");
    await flushPromises();
    expect(state.valid).toBe(false);
    expect((await api().validate()).valid).toBe(false);
  });

  it("date-time: rules get the combined value and reset() empties both parts", async () => {
    const { wrapper, value, state, api } = inForm(UiDateTimeField, "", { rules: [(text: string) => text !== "" || "Pick a moment"] });
    await flushPromises();
    expect((await api().validate()).valid).toBe(false);
    expect(wrapper.get(".ui-field__error").text()).toBe("Pick a moment");
    const [day, time] = wrapper.findAll("input");
    await day?.setValue("2026-12-01");
    await time?.setValue("08:15");
    await time?.trigger("change");
    await flushPromises();
    expect(value.value).toBe("2026-12-01T08:15");
    expect(state.valid).toBe(true);
    await api().reset();
    await flushPromises();
    expect(value.value).toBe("");
    expect(wrapper.findAll("input").map((input) => input.element.value)).toEqual(["", ""]);
  });
});

const OPTIONS = [
  { value: "a", title: "Alpha" },
  { value: "b", title: "Beta" },
];

/** What each shared field puts on its control for a `<v-form disabled>` and `<v-form readonly>`. */
const FIELDS: readonly { name: string; field: Component; initial: unknown; props?: Record<string, unknown>; control: string }[] = [
  { name: "UiTextField", field: UiTextField, initial: "x", control: "input" },
  { name: "UiPasswordField", field: UiPasswordField, initial: "x", control: "input" },
  { name: "UiNumberField", field: UiNumberField, initial: 1, control: "input" },
  { name: "UiQuantityField", field: UiQuantityField, initial: 1000, control: "input" },
  { name: "UiDateField", field: UiDateField, initial: "2026-12-01", control: "input" },
  { name: "UiTimeField", field: UiTimeField, initial: "08:15", control: "input" },
  { name: "UiSelectField", field: UiSelectField, initial: "a", props: { options: OPTIONS }, control: "select" },
  { name: "UiMultiSelectField", field: UiMultiSelectField, initial: ["a"], props: { options: OPTIONS }, control: "button.ui-multiselect__button" },
];

describe("<v-form disabled> and readonly reach the shared fields", () => {
  for (const { name, field, initial, props, control } of FIELDS) {
    it(`${name}: disabled`, async () => {
      const { wrapper } = inForm(field, initial, props, { disabled: true });
      await flushPromises();
      expect(wrapper.get(control).attributes("disabled")).toBeDefined();
    });

    it(`${name}: readonly keeps the value and the control from changing`, async () => {
      const { wrapper, value } = inForm(field, initial, props, { readonly: true });
      await flushPromises();
      const element = wrapper.get(control);
      expect(element.attributes("disabled")).toBeUndefined();
      if (control === "input") expect(element.attributes("readonly")).toBeDefined();
      else expect(element.attributes("aria-readonly")).toBe("true");
      if (control === "button.ui-multiselect__button") {
        await element.trigger("click");
        expect(document.querySelector(".ui-multiselect__panel")).toBeNull();
      }
      expect(value.value).toEqual(initial);
    });

    it(`${name}: its own disabled=false wins over the form`, async () => {
      const { wrapper } = inForm(field, initial, { ...props, disabled: false }, { disabled: true });
      await flushPromises();
      expect(wrapper.get(control).attributes("disabled")).toBeUndefined();
    });
  }

  it("UiDateTimeField: both parts follow the form", async () => {
    const { wrapper } = inForm(UiDateTimeField, "2026-12-01T08:15", {}, { disabled: true });
    await flushPromises();
    for (const input of wrapper.findAll("input")) expect(input.attributes("disabled")).toBeDefined();
  });

  it("UiColorField: disabled turns the fieldset off, readonly blocks picking", async () => {
    const off = inForm(UiColorField, "", { palette: [{ color: "#112233", name: "Navy" }] }, { disabled: true });
    await flushPromises();
    expect(off.wrapper.get("fieldset").attributes("disabled")).toBeDefined();
    cleanup();
    const ro = inForm(UiColorField, "", { palette: [{ color: "#112233", name: "Navy" }] }, { readonly: true });
    await flushPromises();
    await ro.wrapper.get(".ui-color__swatch").trigger("click");
    expect(ro.value.value).toBe("");
  });

  it("a form that is not disabled changes nothing", async () => {
    const { wrapper } = inForm(UiTextField, "x");
    await flushPromises();
    expect(wrapper.get("input").attributes("disabled")).toBeUndefined();
    expect(wrapper.get("input").attributes("readonly")).toBeUndefined();
  });
});
