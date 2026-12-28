import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiMultiSelectField } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const options = [
  { value: 1, title: "Gluten" },
  { value: 2, title: "Milk" },
  { value: 3, title: "Eggs", disabled: true },
  { value: 4, title: "Nuts" },
];

/** `mountAttached` does not know the component's props, so `setProps` gets a plain record. */
function setModel(wrapper: ReturnType<typeof mountAttached>, modelValue: unknown): Promise<void> {
  const props: Record<string, unknown> = { modelValue };
  return wrapper.setProps(props);
}

function mount(props: Record<string, unknown> = {}) {
  const wrapper = mountAttached(UiMultiSelectField, {
    props: {
      label: "Allergens",
      options,
      modelValue: [],
      "onUpdate:modelValue": (value: number[]) => void setModel(wrapper, value),
      ...props,
    },
    global: { plugins: [vuetify()] },
  });
  return wrapper;
}

const button = (wrapper: ReturnType<typeof mount>) => wrapper.get('[role="combobox"]');
const boxes = (wrapper: ReturnType<typeof mount>) => wrapper.findAll<HTMLInputElement>('input[type="checkbox"]');
const panel = (wrapper: ReturnType<typeof mount>) => wrapper.find('[role="dialog"]');
const press = async (target: Element | null, key: string) => {
  target?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  await flushPromises();
};

describe("UiMultiSelectField", () => {
  it("is a labelled combobox that shows the choices as chips", async () => {
    const wrapper = mount({ modelValue: [4, 1], hint: "Pick all that apply" });
    const trigger = button(wrapper);
    expect(wrapper.get("label.ui-field__label").attributes("for")).toBe(trigger.element.id);
    expect(trigger.attributes("aria-expanded")).toBe("false");
    expect(trigger.attributes("aria-describedby")).toBe(`${trigger.element.id}-hint`);
    expect(wrapper.findAll(".ui-multiselect__chip").map((chip) => chip.text())).toEqual(["Gluten", "Nuts"]);
    expect(panel(wrapper).exists()).toBe(false);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await trigger.trigger("click");
    await flushPromises();
    expect(trigger.attributes("aria-controls")).toBe(panel(wrapper).element.id);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("toggles values, keeps their type and the options' order", async () => {
    const wrapper = mount({ modelValue: [4] });
    await button(wrapper).trigger("click");
    await flushPromises();
    await boxes(wrapper)[0]?.setValue(true);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([[1, 4]]);
    await boxes(wrapper)[3]?.setValue(false);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([[1]]);
    expect(panel(wrapper).exists()).toBe(true);
  });

  it("Down opens on the chosen box, Up and Down, Home and End move past a disabled one, Escape returns", async () => {
    const wrapper = mount({ modelValue: [2] });
    const trigger = button(wrapper).element;
    await press(trigger, "ArrowDown");
    const [gluten, milk, , nuts] = boxes(wrapper).map((box) => box.element);
    expect(document.activeElement).toBe(milk);
    await press(document.activeElement, "ArrowDown");
    expect(document.activeElement).toBe(nuts);
    await press(document.activeElement, "ArrowUp");
    await press(document.activeElement, "Home");
    expect(document.activeElement).toBe(gluten);
    await press(document.activeElement, "End");
    expect(document.activeElement).toBe(nuts);
    await press(document.activeElement, "Escape");
    expect(panel(wrapper).exists()).toBe(false);
    expect(document.activeElement).toBe(trigger);
    await press(trigger, "ArrowUp");
    expect(document.activeElement).toBe(boxes(wrapper)[3]?.element);
    await press(document.activeElement, "Enter");
    expect(panel(wrapper).exists()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on a press outside and when the focus leaves the field", async () => {
    const wrapper = mount();
    const outside = document.createElement("button");
    document.body.append(outside);
    await button(wrapper).trigger("click");
    await flushPromises();
    outside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flushPromises();
    expect(panel(wrapper).exists()).toBe(false);
    await button(wrapper).trigger("click");
    await flushPromises();
    outside.focus();
    await flushPromises();
    expect(panel(wrapper).exists()).toBe(false);
  });

  it("disabled does not open; name posts one value per choice", async () => {
    const off = mount({ disabled: true, modelValue: [1] });
    expect(button(off).attributes("disabled")).toBeDefined();
    await press(button(off).element, "ArrowDown");
    expect(panel(off).exists()).toBe(false);
    cleanup();
    const named = mount({ name: "allergens", modelValue: [1, 2], required: true });
    expect(named.findAll<HTMLInputElement>('input[type="hidden"][name="allergens"]').map((input) => input.element.value)).toEqual(["1", "2"]);
    expect(button(named).attributes("aria-required")).toBe("true");
    expect(button(named).attributes("name")).toBeUndefined();
  });

  it("runs rules over the array and shows the message", async () => {
    const wrapper = mount({ rules: [(value: number[]) => value.length > 0 || "Pick one"], placeholder: "None", variant: "filled" });
    await flushPromises();
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
    await (wrapper.vm as unknown as { validate: () => Promise<string[]> }).validate(); // reason: the exposed method
    await flushPromises();
    expect(wrapper.get(".ui-field__error").text()).toBe("Pick one");
    expect(button(wrapper).attributes("aria-invalid")).toBe("true");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await setModel(wrapper, [1]);
    await flushPromises();
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });
});

describe("UiMultiSelectField turned off", () => {
  it("closes its open list, so nothing changes any more", async () => {
    const wrapper = mount();
    await button(wrapper).trigger("click");
    await flushPromises();
    const next: Record<string, unknown> = { disabled: true };
    await wrapper.setProps(next);
    await flushPromises();
    expect(panel(wrapper).exists()).toBe(false);
    expect(button(wrapper).attributes("aria-expanded")).toBe("false");
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });
});
