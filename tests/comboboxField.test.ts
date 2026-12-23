import { afterEach, describe, expect, it } from "vitest";
import { nextTick, reactive } from "vue";

import { UiComboboxField } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const options = [
  { value: "at", title: "Austria" },
  { value: "de", title: "Germany" },
  { value: "is", title: "Iceland", disabled: true },
  { value: "ua", title: "Ukraine" },
];

function field(props: Record<string, unknown> = {}) {
  const w = mountAttached(UiComboboxField, { props: { label: "Country", options, ...props } });
  const input = w.get("input[role=combobox]");
  const element = input.element as HTMLInputElement;
  const titles = () => w.findAll("[role=option]").map((option) => option.text());
  const picked = () => w.emitted("update:modelValue")?.at(-1);
  return { w, input, element, titles, picked };
}

describe("UiComboboxField", () => {
  it("is a labelled combobox that shows the chosen title and filters as you type", async () => {
    const { w, input, element, titles } = field({ modelValue: "de" });
    expect(w.get("label").attributes("for")).toBe(element.id);
    expect(element.value).toBe("Germany");
    expect(input.attributes("aria-expanded")).toBe("false");
    await input.trigger("click");
    expect(titles()).toEqual(["Austria", "Germany", "Iceland", "Ukraine"]);
    expect(w.get("[role=listbox]").element.id).toBe(input.attributes("aria-controls"));
    await input.setValue("an");
    expect(titles()).toEqual(["Germany", "Iceland"]);
    expect(w.get("[role=status]").text()).toBe("2 choices");
    await input.setValue("zz");
    expect(titles()).toEqual([]);
    expect(w.get("[role=status]").text()).toBe("No matches.");
  });

  it("moves with the arrows past a disabled option and takes with Enter, the focus staying in the input", async () => {
    const { w, input, element, picked } = field();
    element.focus();
    await input.trigger("keydown", { key: "ArrowDown" });
    const active = () => w.get("[role=option][aria-selected=true]").text();
    expect(active()).toBe("Austria");
    expect(input.attributes("aria-activedescendant")).toBe(w.get("[role=option][aria-selected=true]").element.id);
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    expect(active()).toBe("Ukraine");
    await input.trigger("keydown", { key: "Enter" });
    expect(picked()).toEqual(["ua"]);
    expect(element.value).toBe("Ukraine");
    expect(input.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(element);
  });

  it("opens without marking with Alt+Down, and takes a click", async () => {
    const { w, input, picked } = field();
    await input.trigger("keydown", { key: "ArrowDown", altKey: true });
    expect(input.attributes("aria-expanded")).toBe("true");
    expect(w.find("[role=option][aria-selected=true]").exists()).toBe(false);
    await w.findAll("[role=option]")[2]?.trigger("click");
    expect(picked()).toBeUndefined();
    await w.findAll("[role=option]")[1]?.trigger("click");
    expect(picked()).toEqual(["de"]);
  });

  it("closes on Escape first and clears on the second", async () => {
    const { input, element, picked } = field({ modelValue: "de" });
    await input.setValue("uk");
    await input.trigger("keydown", { key: "Escape" });
    expect(element.value).toBe("Germany");
    expect(picked()).toBeUndefined();
    await input.trigger("keydown", { key: "Escape" });
    expect(picked()).toEqual([""]);
    expect(element.value).toBe("");
  });

  it("keeps only options when the field is left", async () => {
    const typed = async (value: string) => {
      const made = field({ modelValue: "de" });
      await made.input.setValue(value);
      await made.input.trigger("focusout");
      await nextTick();
      return made;
    };
    expect((await typed("ukraine")).picked()).toEqual(["ua"]);
    expect((await typed("")).picked()).toEqual([""]);
    for (const value of ["Ukr", "Iceland"]) {
      const left = await typed(value);
      expect(left.picked()).toBeUndefined();
      expect(left.element.value).toBe("Germany");
      expect(left.input.attributes("aria-expanded")).toBe("false");
    }
  });

  it("does not open when readonly or disabled, and posts its value under name", async () => {
    for (const lock of [{ readonly: true }, { disabled: true }]) {
      const { input } = field({ ...lock, modelValue: "de" });
      await input.trigger("click");
      await input.trigger("keydown", { key: "ArrowDown" });
      expect(input.attributes("aria-expanded")).toBe("false");
    }
    const { w } = field({ name: "country", modelValue: "de" });
    const hidden = w.get("input[type=hidden]").element as HTMLInputElement;
    expect([hidden.name, hidden.value]).toEqual(["country", "de"]);
  });

  it("blocks form submission while required and empty", async () => {
    const { w, input, element } = field({ required: true, name: "country" });
    const root = w.element as HTMLElement;
    const form = document.createElement("form");
    root.before(form);
    form.append(root);
    expect(form.checkValidity()).toBe(false);
    await input.trigger("click");
    await w.findAll("[role=option]")[1]?.trigger("click");
    expect(element.value).toBe("Germany");
    expect(form.checkValidity()).toBe(true);
    form.before(root);
    form.remove();
  });

  it("does not post a value that is not in the options", async () => {
    const list = reactive([...options]);
    const { w, element } = field({ options: list, required: true, name: "country", modelValue: "de" });
    const hidden = w.get("input[type=hidden]").element as HTMLInputElement;
    const removed = list.splice(1, 1);
    await nextTick();
    expect([element.value, hidden.value]).toEqual(["", ""]);
    expect(element.validity.valueMissing).toBe(true);
    list.push(...removed);
    await nextTick();
    expect(hidden.value).toBe("de");
  });

  it("leaves the Enter that ends an input method composition to the input method", async () => {
    const { input, picked } = field();
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "Enter", isComposing: true });
    expect(picked()).toBeUndefined();
    expect(input.attributes("aria-expanded")).toBe("true");
  });

  it("describes the hint and error on the input and passes axe, closed and open", async () => {
    const { w, input } = field({ hint: "Where to send it.", error: "Pick a country.", required: true });
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(input.attributes("aria-required")).toBe("true");
    expect(input.attributes("aria-describedby")?.split(" ")).toHaveLength(2);
    expect((await runAxe(w.element)).violations).toEqual([]);
    await input.trigger("click");
    expect((await runAxe(w.element)).violations).toEqual([]);
  });
});
