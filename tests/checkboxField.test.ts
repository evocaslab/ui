import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { VForm } from "vuetify/components";

import { focusFirstError, UiCheckboxField } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const clean = async (): Promise<unknown[]> => (await axe.run(document.body, axeOptions)).violations;
const css = readFileSync(resolve(process.cwd(), "src/forms/checkbox.css"), "utf8");

/** What the field exposes to a parent's template ref. */
function isValidatable(vm: object): vm is { validate: () => Promise<string[]>; resetValidation: () => Promise<void> } {
  return typeof Reflect.get(vm, "validate") === "function" && typeof Reflect.get(vm, "resetValidation") === "function";
}

/** A field with a real `v-model`, without Vuetify. */
function mountField(start: boolean | string[] = false, props: Record<string, unknown> = {}) {
  const model = ref<boolean | string[]>(start);
  const Host = defineComponent(() => () =>
    h(UiCheckboxField, {
      label: "Send news",
      ...props,
      modelValue: model.value,
      "onUpdate:modelValue": (value: unknown) => {
        model.value = value as boolean | string[];
      },
    }),
  );
  const wrapper = mountAttached(Host);
  const input = wrapper.get<HTMLInputElement>("input");
  return { wrapper, model, input };
}

describe("UiCheckboxField", () => {
  it("is a native checkbox named by its visible label, and toggles the model", async () => {
    const { wrapper, model, input } = mountField();
    expect(input.attributes("type")).toBe("checkbox");
    expect(input.attributes("role")).toBeUndefined();
    expect(wrapper.get(`label[for="${input.element.id}"]`).text()).toBe("Send news");
    input.element.click();
    await nextTick();
    expect(model.value).toBe(true);
    input.element.click();
    await nextTick();
    expect(model.value).toBe(false);
    expect(await clean()).toEqual([]);
  });

  it("variant switch is the same native input with role switch", async () => {
    const { wrapper, model, input } = mountField(true, { variant: "switch" });
    expect(input.attributes("type")).toBe("checkbox");
    expect(input.attributes("role")).toBe("switch");
    expect(input.element.checked).toBe(true);
    expect(wrapper.get(".ui-check").classes()).toContain("ui-check--switch");
    input.element.click();
    await nextTick();
    expect(model.value).toBe(false);
    expect(await clean()).toEqual([]);
  });

  it("with `value`, adds and removes it in an array model", async () => {
    const { model, input } = mountField(["b"], { value: "a" });
    expect(input.element.checked).toBe(false);
    input.element.click();
    await nextTick();
    expect(model.value).toEqual(["b", "a"]);
    input.element.click();
    await nextTick();
    expect(model.value).toEqual(["b"]);
  });

  it("follows a parent that does not take the change", async () => {
    // The parent listens and keeps its value (a save that the server refused).
    const wrapper = mountAttached(UiCheckboxField, { props: { label: "Saved on the server", modelValue: false, "onUpdate:modelValue": () => undefined } });
    const input = wrapper.get<HTMLInputElement>("input");
    input.element.click();
    await flushPromises();
    expect(wrapper.emitted("update:modelValue")).toEqual([[true]]);
    expect(input.element.checked).toBe(false);
  });

  it("shows hint and error, linked to the input, and marks it invalid", async () => {
    const { wrapper, input } = mountField(false, { hint: "Once a week.", error: "You have to accept." });
    const id = input.element.id;
    expect(input.attributes("aria-describedby")).toBe(`${id}-hint ${id}-error`);
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(wrapper.get(`#${id}-hint`).text()).toBe("Once a week.");
    expect(wrapper.get(`#${id}-error`).text()).toBe("You have to accept.");
    expect(await clean()).toEqual([]);
  });

  it("passes native attributes to the input, class and style to the root", () => {
    const { wrapper, input } = mountField(false, { name: "news", required: true, "data-testid": "news", "aria-label": "Tell me", class: "mine" });
    expect(input.attributes("name")).toBe("news");
    expect(input.element.required).toBe(true);
    expect(input.attributes("data-testid")).toBe("news");
    expect(input.attributes("aria-label")).toBe("Tell me");
    expect(wrapper.get(".ui-check").classes()).toContain("mine");
    expect(input.classes()).not.toContain("mine");
  });

  it("disabled cannot be changed; readonly keeps focus but not the change", async () => {
    const off = mountField(false, { disabled: true });
    expect(off.input.element.disabled).toBe(true);
    off.input.element.click();
    await nextTick();
    expect(off.model.value).toBe(false);
    off.wrapper.unmount();
    const fixed = mountField(true, { readonly: true });
    expect(fixed.input.attributes("aria-readonly")).toBe("true");
    fixed.input.element.click();
    await flushPromises();
    expect(fixed.model.value).toBe(true);
    expect(fixed.input.element.checked).toBe(true);
    fixed.input.element.focus();
    expect(document.activeElement).toBe(fixed.input.element);
    expect(await clean()).toEqual([]);
  });

  it("indeterminate is the input's own mixed state and survives a press the parent ignores", async () => {
    const state = ref({ modelValue: false, indeterminate: true });
    const wrapper = mountAttached(defineComponent(() => () => h(UiCheckboxField, { label: "All", ...state.value })));
    const input = wrapper.get<HTMLInputElement>("input");
    await nextTick();
    expect(input.element.indeterminate).toBe(true);
    input.element.click();
    await flushPromises();
    expect(input.element.indeterminate).toBe(true);
    state.value = { modelValue: true, indeterminate: false };
    await nextTick();
    expect(input.element.indeterminate).toBe(false);
    expect(input.element.checked).toBe(true);
    expect(await clean()).toEqual([]);
  });

  it("a switch has no mixed state", async () => {
    const { input } = mountField(false, { variant: "switch", indeterminate: true });
    await nextTick();
    expect(input.element.indeterminate).toBe(false);
  });

  it("hides the label from sight only, and takes a label slot for rich text", () => {
    const hidden = mountField(false, { hideLabel: true });
    expect(hidden.wrapper.get(".ui-check").classes()).toContain("ui-check--nolabel");
    expect(hidden.wrapper.get("label").text()).toBe("Send news");
    hidden.wrapper.unmount();
    const rich = mountAttached(UiCheckboxField, { props: { label: "Terms", modelValue: false }, slots: { label: () => h("span", ["I accept the ", h("a", { href: "/terms" }, "terms")]) } });
    expect(rich.get("label").text()).toBe("I accept the terms");
  });

  it("puts `help` behind a button outside the label", () => {
    const { wrapper } = mountField(false, { help: "Longer words." });
    expect(wrapper.get(".ui-check__row > :not(label) button").attributes("aria-label")).toBe("About Send news");
    expect(wrapper.find("label button").exists()).toBe(false);
  });

  it("joins a Vuetify form: rules, validate, focus on error and reset", async () => {
    const model = ref(false);
    const element = ref<InstanceType<typeof VForm> | null>(null);
    const Host = defineComponent(() => () =>
      h(VForm, { ref: element }, {
        default: () =>
          h(UiCheckboxField, {
            label: "I accept",
            rules: [(value: unknown) => value === true || "Accept first"],
            modelValue: model.value,
            "onUpdate:modelValue": (value: unknown) => {
              model.value = value === true;
            },
          }),
      }),
    );
    const wrapper = mountAttached(Host, { global: { plugins: [vuetify()] } });
    await flushPromises();
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
    const input = wrapper.get<HTMLInputElement>("input");
    await focusFirstError(element.value);
    await flushPromises();
    expect(document.activeElement).toBe(input.element);
    expect(wrapper.get(".ui-field__error").text()).toBe("Accept first");
    input.element.click();
    await flushPromises();
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
    expect((await element.value?.validate())?.valid).toBe(true);
    element.value?.reset();
    await flushPromises();
    expect(model.value).toBe(false);
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });

  it("exposes validate and resetValidation without a form", async () => {
    const wrapper = mountAttached(UiCheckboxField, { props: { label: "Confirm", modelValue: false, rules: [(value: unknown) => value === true || "Please confirm."] } });
    const field: object = wrapper.getComponent(UiCheckboxField).vm;
    // The component is generic, so its instance type does not carry what it exposes: check at run time.
    if (!isValidatable(field)) throw new Error("UiCheckboxField exposes no validate / resetValidation");
    expect(await field.validate()).toEqual(["Please confirm."]);
    await nextTick();
    expect(wrapper.get(".ui-field__error").text()).toBe("Please confirm.");
    await field.resetValidation();
    await nextTick();
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });

  it("is disabled by a disabled form", () => {
    const Host = defineComponent(() => () => h(VForm, { disabled: true }, { default: () => h(UiCheckboxField, { label: "A", modelValue: false }) }));
    expect(mountAttached(Host, { global: { plugins: [vuetify()] } }).get<HTMLInputElement>("input").element.disabled).toBe(true);
  });

  it("has a 44 px target", () => {
    expect(css).toMatch(/\.ui-check__label\s*\{[^}]*min-height:\s*var\(--ui-field-height,\s*44px\)[^}]*min-width:\s*44px/u);
  });
});
