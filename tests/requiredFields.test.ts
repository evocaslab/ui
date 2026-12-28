// A required field says so before anyone gets it wrong, an error waits for a change or a real attempt, and a refused
// submit goes to the first wrong field with the library's own message.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";

import { SHELL_TEXT_UK, UiCheckboxField, UiComboboxField, UiDateField, UiDateTimeField, UiMultiSelectField, UiNumberField, UiPageForm, UiPasswordField, UiQuantityField, UiSelectField, UiTextField, UiTimeField, uiShellConfigKey } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const options = [{ value: "a", title: "A" }, { value: "b", title: "B" }];
const needed = (value: unknown): boolean | string => (value !== "" && value !== null) || "Fill it in";

describe("a required field", () => {
  const fields = [
    { name: "UiTextField", component: UiTextField, props: {} },
    { name: "UiPasswordField", component: UiPasswordField, props: {} },
    { name: "UiNumberField", component: UiNumberField, props: {} },
    { name: "UiQuantityField", component: UiQuantityField, props: { unit: "" } },
    { name: "UiDateField", component: UiDateField, props: {} },
    { name: "UiTimeField", component: UiTimeField, props: {} },
    { name: "UiDateTimeField", component: UiDateTimeField, props: {} },
    { name: "UiSelectField", component: UiSelectField, props: { options } },
    { name: "UiComboboxField", component: UiComboboxField, props: { options } },
    { name: "UiMultiSelectField", component: UiMultiSelectField, props: { options, modelValue: [] } },
    { name: "UiCheckboxField", component: UiCheckboxField, props: { modelValue: false } },
  ];

  for (const { name, component, props } of fields) {
    it(`${name}: is marked in the label and for screen readers, and an optional one is not`, async () => {
      const wrapper = mountAttached(component, { props: { label: "Name", required: true, ...props } });
      const mark = wrapper.get("[data-required]");
      expect(mark.attributes("data-required")).toBe("required");
      // The word is drawn by CSS, so the label's text (and every test that finds the field by it) stays.
      expect(mark.text()).toContain("Name");
      expect(mark.text()).not.toContain("required");
      expect(wrapper.find('input:required, select:required, [aria-required="true"]').exists()).toBe(true);
      expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
      cleanup();
      expect(mountAttached(component, { props: { label: "Name", required: false, ...props } }).find("[data-required]").exists()).toBe(false);
    });
  }

  it("speaks the app's language, and an empty text turns the mark off", () => {
    const mark = (fieldRequired: string) =>
      mountAttached(UiTextField, { props: { label: "Name", required: true }, global: { provide: { [uiShellConfigKey as symbol]: { text: { fieldRequired } } } } }).get("label").attributes("data-required");
    expect(SHELL_TEXT_UK.fieldRequired).toBe("обов’язково");
    expect(mark(SHELL_TEXT_UK.fieldRequired)).toBe("обов’язково");
    expect(mark("")).toBeUndefined();
  });

  it("the mark is a visible word that is not read twice", () => {
    const css = readFileSync(`${process.cwd()}/src/forms/fields.css`, "utf8");
    expect(css).toMatch(/\[data-required\]::after \{[^}]*content: " \(" attr\(data-required\) "\)"; content: " \(" attr\(data-required\) "\)" \/ "";/u);
  });
});

describe("when an error appears", () => {
  const leave = async (input: { trigger: (name: string) => Promise<void> }): Promise<void> => {
    await input.trigger("focusout");
    await flushPromises();
  };

  for (const validateOn of [undefined, "blur"]) {
    it(`not for passing by, but after a change (validate-on ${validateOn ?? "default"})`, async () => {
      const wrapper = mountAttached(UiTextField, { props: { label: "Name", rules: [needed], validateOn } });
      await flushPromises();
      await leave(wrapper.get("input"));
      expect(wrapper.find(".ui-field__error").exists()).toBe(false);
      expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined();
      await wrapper.get("input").setValue("a");
      await wrapper.get("input").setValue("");
      await leave(wrapper.get("input"));
      expect(wrapper.get(".ui-field__error").text()).toBe("Fill it in");
    });
  }

  it("after an attempt; a reset starts again", async () => {
    const wrapper = mountAttached(UiTextField, { props: { label: "Name", rules: [needed] } });
    const api = wrapper.vm as unknown as { validate: () => Promise<string[]>; resetValidation: () => Promise<void> }; // reason: the exposed methods
    expect(await api.validate()).toEqual(["Fill it in"]);
    await flushPromises();
    expect(wrapper.get(".ui-field__error").text()).toBe("Fill it in");
    await api.resetValidation();
    await leave(wrapper.get("input"));
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });
});

describe("a refused submit of UiPageForm", () => {
  /** Three fields; the first is right, the next two are wrong. `rules: false` leaves the third to the browser alone. */
  function page(first: Record<string, unknown>, second: Record<string, unknown>) {
    const sent = ref(0);
    const Host = defineComponent(() => () =>
      h(UiPageForm, { title: "New repair", status: "ready", onSubmit: () => (sent.value += 1) }, () => [
        h(UiTextField, { label: "Shop", name: "shop", modelValue: "North", rules: [needed], required: true }),
        h(UiTextField, { label: "Bike", name: "bike", ...first }),
        h(UiTextField, { label: "Problem", name: "problem", ...second }),
      ]),
    );
    return { wrapper: mountAttached(Host), sent };
  }
  const press = async (wrapper: ReturnType<typeof page>["wrapper"]): Promise<void> => {
    wrapper.get<HTMLButtonElement>("button[type=submit]").element.click();
    await flushPromises();
  };

  it("shows every message and focuses the first wrong field, also when the fields are natively required", async () => {
    for (const native of [{}, { required: true }]) {
      const { wrapper, sent } = page({ rules: [needed], ...native }, { rules: [needed], ...native });
      await press(wrapper);
      expect(wrapper.findAll(".ui-field__error").map((message) => message.text())).toEqual(["Fill it in", "Fill it in"]);
      expect(document.activeElement).toBe(wrapper.get("input[name=bike]").element);
      expect(sent.value).toBe(0);
      cleanup();
    }
  });

  it("leaves a required field without rules to the browser's own message, in its place in the order", async () => {
    const { wrapper, sent } = page({ required: true }, { rules: [needed], required: true });
    const bike = wrapper.get<HTMLInputElement>("input[name=bike]").element;
    let told = 0;
    bike.addEventListener("invalid", (event) => {
      if (!event.defaultPrevented) told += 1;
    });
    await press(wrapper);
    expect(told).toBe(1);
    expect(wrapper.findAll(".ui-field__error")).toHaveLength(1);
    expect(sent.value).toBe(0);
  });
});
