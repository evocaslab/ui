// One contract for every field (`UiFieldProps`): the same props do the same thing on each of them. A new `Ui…Field`
// export fails the first test until it has a line in the table. `UiFileInput` is not in it: it takes files and reports
// each refused one by itself, so it has no value for rules to judge.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { type Component, defineComponent, h, provide } from "vue";

import * as library from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const options = [{ value: "a", title: "A" }, { value: "b", title: "B" }];

interface FieldCase {
  /** What this field needs besides the contract. */
  props?: Record<string, unknown>;
  /** The element that carries `aria-invalid`, when the first input does not. */
  control?: string;
}

const FIELDS: Record<string, FieldCase> = {
  UiTextField: {},
  UiPasswordField: {},
  UiNewPasswordField: {},
  UiNumberField: {},
  UiQuantityField: {},
  UiSelectField: { props: { options }, control: "select" },
  UiComboboxField: { props: { options } },
  UiMultiSelectField: { props: { options, modelValue: [] }, control: "[role=combobox]" },
  UiCheckboxField: { props: { modelValue: false } },
  UiDateField: {},
  UiTimeField: {},
  UiDateTimeField: {},
  UiColorField: { control: "input:not([type=color])" },
  UiIconField: { props: { icons: [{ value: "static:star", name: "Star", path: "M0 0h24v24H0z" }] }, control: "[role=radiogroup]" },
  UiTagsField: {},
  UiTemplateField: { props: { fields: [] }, control: "textarea" },
  UiAddressSearch: { props: { search: () => Promise.resolve([]) } },
};
const CONTRACT = ["label", "hint", "error", "errors", "invalid", "rules", "validateOn"];

interface FieldInstance {
  validate: () => Promise<string[]>;
  resetValidation: () => Promise<void>;
}

const components = library as unknown as Record<string, Component & { props: Record<string, unknown> }>;

/** The text of every element the field's parts name as their description. */
function described(root: Element): string {
  return [root, ...root.querySelectorAll("[aria-describedby]")]
    .flatMap((node) => (node.getAttribute("aria-describedby") ?? "").split(" "))
    .map((id) => (id === "" ? "" : (document.getElementById(id)?.textContent ?? "")))
    .join(" ");
}

it("knows every field the library exports", () => {
  const exported = Object.keys(library).filter((name) => /^Ui\w+Field$/u.test(name));
  expect(exported.filter((name) => !(name in FIELDS))).toEqual([]);
});

for (const [name, { props = {}, control = "input" }] of Object.entries(FIELDS)) {
  describe(name, () => {
    const mount = (extra: Record<string, unknown> = {}) => {
      const component = components[name];
      if (component === undefined) throw new Error(`${name} is not exported`);
      const wrapper = mountAttached(component, { props: { label: "Colour of the door", ...props, ...extra } });
      return { wrapper, field: wrapper.vm as unknown as FieldInstance, wrong: () => wrapper.get(control).attributes("aria-invalid") };
    };

    it("declares the whole contract and shows its label", () => {
      expect(CONTRACT.filter((key) => !(key in (components[name]?.props ?? {})))).toEqual([]);
      const { wrapper, wrong } = mount();
      expect(wrapper.text()).toContain("Colour of the door");
      expect(wrong()).toBeUndefined();
    });

    it("describes itself with the hint and the error, and is marked wrong", async () => {
      const { wrapper, wrong } = mount({ hint: "As on the sign", error: "Not known here" });
      await flushPromises();
      expect(described(wrapper.element)).toContain("As on the sign");
      expect(described(wrapper.element)).toContain("Not known here");
      expect(wrong()).toBe("true");
      expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    });

    it("shows every one of `errors`, which win over `error`", async () => {
      const { wrapper } = mount({ error: "The single one", errors: ["First", "Second"] });
      await flushPromises();
      expect(described(wrapper.element)).toContain("First");
      expect(described(wrapper.element)).toContain("Second");
      expect(wrapper.text()).not.toContain("The single one");
    });

    it("is marked wrong without a message by `invalid`", async () => {
      const { wrong } = mount({ invalid: true });
      await flushPromises();
      expect(wrong()).toBe("true");
    });

    it("fails a surrounding form it joined (`rules`, `[]` too) while it has an `error`", async () => {
      const component = components[name];
      if (component === undefined) throw new Error(`${name} is not exported`);
      const fields: { validate: () => Promise<string[]> }[] = [];
      const nothing = (): void => undefined;
      const Form = defineComponent({
        setup() {
          provide(Symbol.for("vuetify:form"), { register: (field: (typeof fields)[number]) => fields.push(field), unregister: nothing, update: nothing });
          return () => h(component, { label: "Colour of the door", ...props, rules: [], error: "Not known here" });
        },
      });
      mountAttached(Form);
      const found = await Promise.all(fields.map((field) => field.validate()));
      expect(found.flat()).toContain("Not known here");
    });

    it("runs its rules on `validate()` and forgets them on `resetValidation()`", async () => {
      const { wrapper, field, wrong } = mount({ rules: [() => "Choose another"], validateOn: "submit" });
      await flushPromises();
      expect(wrapper.text()).not.toContain("Choose another");
      expect(await field.validate()).toEqual(["Choose another"]);
      await flushPromises();
      expect(described(wrapper.element)).toContain("Choose another");
      expect(wrong()).toBe("true");
      await field.resetValidation();
      await flushPromises();
      expect(wrapper.text()).not.toContain("Choose another");
      expect(wrong()).toBeUndefined();
    });
  });
}

describe("UiAddressSearch as a field", () => {
  it("gives its attributes to the input and keeps class and style on the field", () => {
    const wrapper = mountAttached(library.UiAddressSearch, {
      props: { label: "Address", search: () => Promise.resolve([]) },
      attrs: { class: "mine", id: "where", name: "address", disabled: true, required: true },
    });
    const input = wrapper.get<HTMLInputElement>("input");
    expect(wrapper.classes()).toContain("mine");
    expect(input.classes()).not.toContain("mine");
    expect([input.element.id, input.element.name, input.element.disabled, input.element.required]).toEqual(["where", "address", true, true]);
    expect(wrapper.get("label").attributes("for")).toBe("where");
  });

  it("keeps its text on Escape while it is read-only", async () => {
    const wrapper = mountAttached(library.UiAddressSearch, {
      props: { label: "Address", search: () => Promise.resolve([]), modelValue: "Main Street 1" },
      attrs: { readonly: true },
    });
    await wrapper.get("input").trigger("keydown", { key: "Escape" });
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });
});

it("UiNewPasswordField keeps the caller's description beside its checklist", () => {
  const wrapper = mountAttached(library.UiNewPasswordField, { props: { label: "Password" }, attrs: { "aria-describedby": "mine" } });
  const ids = (wrapper.get("input").attributes("aria-describedby") ?? "").split(" ");
  expect(ids).toContain("mine");
  expect(ids).toHaveLength(2);
});
