import { afterEach, describe, expect, it } from "vitest";
import axe from "axe-core";

import { UiSelectField } from "../src";
import { axeOptions, cleanup, mountAttached, setProps } from "./helpers";

afterEach(cleanup);

const options = [
  { value: "g", title: "Grams" },
  { value: "ml", title: "Millilitres" },
  { value: "kg", title: "Kilograms", disabled: true },
];

function select(wrapper: { find: (s: string) => { element: Element } }): HTMLSelectElement {
  const el = wrapper.find("select").element;
  if (!(el instanceof HTMLSelectElement)) throw new Error("no select");
  return el;
}

describe("UiSelectField", () => {
  it("is a native select linked to its label, with the options, the value and v-model", async () => {
    const w = mountAttached(UiSelectField, { props: { label: "Unit", options, modelValue: "ml" } });
    const el = select(w);
    expect(w.find("label").attributes("for")).toBe(el.id);
    expect(el.id).toMatch(/^ui-field-/);
    expect([...el.options].map((o) => [o.value, o.text, o.disabled])).toEqual([
      ["g", "Grams", false],
      ["ml", "Millilitres", false],
      ["kg", "Kilograms", true],
    ]);
    expect(el.value).toBe("ml");
    await w.find("select").setValue("g");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["g"]);
    expect(w.find(".ui-select__chevron").attributes("aria-hidden")).toBe("true");
  });

  it("adds a placeholder option with the empty value, not pickable back when required", () => {
    const w = mountAttached(UiSelectField, { props: { label: "Unit", options, placeholder: "Choose a unit" } });
    const first = select(w).options[0];
    expect([first?.value, first?.text, first?.disabled]).toEqual(["", "Choose a unit", false]);
    expect(select(w).value).toBe("");
    const r = mountAttached(UiSelectField, { props: { label: "Unit", options, placeholder: "Choose a unit" }, attrs: { required: true, name: "unit" } });
    expect(select(r).options[0]?.disabled).toBe(true);
    expect(select(r).required).toBe(true);
    expect(select(r).name).toBe("unit");
    expect(select(r).checkValidity()).toBe(false);
  });

  it("passes disabled to the select", () => {
    const w = mountAttached(UiSelectField, { props: { label: "Unit", options }, attrs: { disabled: true } });
    expect(select(w).disabled).toBe(true);
  });

  it("describes the hint and every error, and marks invalid with or without a message", () => {
    const w = mountAttached(UiSelectField, { props: { label: "Unit", options, hint: "How it is counted.", errors: ["Pick a unit.", "Not in stock."] } });
    const el = select(w);
    const ids = (el.getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent?.trim())).toEqual(["How it is counted.", "Pick a unit.Not in stock."]);
    expect(el.getAttribute("aria-invalid")).toBe("true");
    expect(w.classes()).toContain("ui-field--invalid");
    const plain = mountAttached(UiSelectField, { props: { label: "Unit", options } });
    expect(select(plain).getAttribute("aria-invalid")).toBeNull();
    expect(select(plain).getAttribute("aria-describedby")).toBeNull();
    const flagged = mountAttached(UiSelectField, { props: { label: "Unit", options, invalid: true } });
    expect(select(flagged).getAttribute("aria-invalid")).toBe("true");
    expect(flagged.find(".ui-field__errors").exists()).toBe(false);
  });

  it("has the filled variant, floats the label with a value or placeholder, and passes axe", async () => {
    const w = mountAttached(UiSelectField, { props: { label: "Status", options, variant: "filled" } });
    expect(w.classes()).toContain("ui-field--filled");
    expect(w.classes()).not.toContain("ui-field--floated");
    await w.find("select").setValue("g");
    expect(w.classes()).toContain("ui-field--floated");
    mountAttached(UiSelectField, { props: { label: "Unit", options, placeholder: "Choose", help: "About units", error: "Pick one." } });
    const results = await axe.run(document.body, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("keeps number values as numbers in the model", async () => {
    const sizes = [
      { value: 1, title: "Small" },
      { value: 2, title: "Medium" },
      { value: 10, title: "Large" },
    ];
    const w = mountAttached(UiSelectField, { props: { label: "Size", options: sizes, modelValue: 2, placeholder: "Any size" } });
    const el = select(w);
    expect(el.value).toBe("2");
    expect([...el.options].map((o) => o.value)).toEqual(["", "1", "2", "10"]);
    await w.find("select").setValue("10");
    expect(w.emitted("update:modelValue")?.[0]).toEqual([10]);
    await w.find("select").setValue("");
    expect(w.emitted("update:modelValue")?.[1]).toEqual([""]);
  });

  describe("a value that no option has", () => {
    const chosen = (w: ReturnType<typeof mountAttached>): string => select(w).selectedOptions[0]?.textContent ?? "";

    it("says so in a disabled option instead of a blank field, and changes nothing", () => {
      const w = mountAttached(UiSelectField, { props: { label: "Unit", options, modelValue: "gone" } });
      expect(chosen(w)).toBe("No longer available");
      expect(select(w).selectedOptions[0]?.disabled).toBe(true);
      expect(w.emitted("update:modelValue")).toBeUndefined();
    });

    it("takes the app's words, and still fails a required field", () => {
      const w = mountAttached(UiSelectField, { props: { label: "Unit", options, modelValue: "gone", missingLabel: "Pinch (removed)" }, attrs: { required: true } });
      expect(chosen(w)).toBe("Pinch (removed)");
      expect(select(w).checkValidity()).toBe(false);
    });

    it("stays as it was for an empty value, a known one, and options that are still loading", () => {
      for (const props of [{ options, modelValue: "" }, { options, modelValue: "g" }, { options: [], modelValue: "g" }]) {
        expect(mountAttached(UiSelectField, { props: { label: "Unit", ...props } }).text()).not.toContain("No longer available");
      }
    });

    it("is valid again once an option is picked", async () => {
      const w = mountAttached(UiSelectField, { props: { label: "Unit", options, modelValue: "gone" }, attrs: { required: true } });
      await setProps(w, { modelValue: "g" });
      expect(select(w).checkValidity()).toBe(true);
      expect(w.text()).not.toContain("No longer available");
    });
  });

  it("keeps its label, hint and error when the app gives it an id", () => {
    const w = mountAttached(UiSelectField, { props: { label: "Unit", options, modelValue: "g", hint: "Of the pack", error: "Pick one" }, attrs: { id: "unit" } });
    const el = select(w);
    expect(el.id).toBe("unit");
    expect([...el.labels].map((label) => label.textContent)).toEqual(["Unit"]);
    expect(el.getAttribute("aria-describedby")).toBe("unit-hint unit-error");
    expect(w.find("#unit-error").text()).toBe("Pick one");
  });

  it("takes focus from Tab order like any select and keeps the value on keyboard change", async () => {
    const w = mountAttached(UiSelectField, { props: { label: "Unit", options, modelValue: "g" } });
    const el = select(w);
    el.focus();
    expect(document.activeElement).toBe(el);
    expect(el.tabIndex).toBe(0);
    el.selectedIndex = 1;
    await w.find("select").trigger("change");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["ml"]);
  });
});
