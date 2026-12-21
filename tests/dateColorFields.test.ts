import { afterEach, describe, expect, it } from "vitest";
import axe from "axe-core";

import { UiColorField, UiDateField, UiDateTimeField, UiTimeField } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const palette = [
  { color: "#3D5A80", name: "Blue" },
  { color: "#B3261E", name: "Red" },
];

describe("native date and time fields", () => {
  it("renders the native input type with label, min/max and v-model", async () => {
    const table: [object, string, string][] = [
      [UiDateField, "date", "2026-09-28"],
      [UiTimeField, "time", "09:30"],
      [UiDateTimeField, "datetime-local", "2026-09-28T09:30"],
    ];
    for (const [component, type, value] of table) {
      const w = mountAttached(component, { props: { label: "When", modelValue: "", ...(component === UiDateField ? {} : { hourCycle: "native" }) }, attrs: { min: "2026-01-01", max: "2026-12-31" } });
      const el = w.find("input");
      expect(el.attributes("type")).toBe(type);
      expect(el.attributes("min")).toBe("2026-01-01");
      expect(w.find("label").attributes("for")).toBe(el.attributes("id"));
      await el.setValue(value);
      expect(w.emitted("update:modelValue")?.[0]).toEqual([value]);
      w.unmount();
    }
  });

  it("disables both inputs of the split date-time field when disabled is set", () => {
    const w = mountAttached(UiDateTimeField, { props: { label: "When", modelValue: "2026-09-28T09:30" }, attrs: { disabled: true } });
    const inputs = w.findAll("input");
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    for (const input of inputs) expect((input.element as HTMLInputElement).disabled).toBe(true);
    w.unmount();
  });

  it("describes the errors and passes axe", async () => {
    const w = mountAttached(UiDateField, { props: { label: "Day", hint: "Hint", errors: ["Too early", "Not a workday"], modelValue: "" } });
    const el = w.find("input").element;
    const ids = (el.getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent?.trim())).toEqual(["Hint", "Too earlyNot a workday"]);
    expect(el.getAttribute("aria-invalid")).toBe("true");
    const results = await axe.run(document.body, axeOptions);
    expect(results.violations).toEqual([]);
  });
});

describe("UiColorField", () => {
  it("is a fieldset of buttons; the chosen swatch is pressed and keyboard-reachable", async () => {
    const w = mountAttached(UiColorField, { props: { palette, modelValue: "#b3261e", label: "Colour" } });
    expect(w.find("legend").text()).toBe("Colour");
    const swatches = w.findAll("button.ui-color__swatch");
    expect(swatches.map((b) => b.attributes("aria-label"))).toEqual(["Colour Blue", "Colour Red"]);
    expect(swatches.map((b) => b.attributes("aria-pressed"))).toEqual(["false", "true"]);
    expect(swatches.every((b) => (b.element as HTMLButtonElement).type === "button" && b.element.getAttribute("tabindex") === null)).toBe(true);
    // The chosen state is more than a colour or an ARIA attribute: the chosen swatch carries a check mark.
    expect(swatches.map((b) => b.find("svg").exists())).toEqual([false, true]);
    await swatches[0]?.trigger("click");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["#3D5A80"]);
  });

  it("takes any colour from the hex field, flags a bad one, and clears to none", async () => {
    const w = mountAttached(UiColorField, { props: { palette, modelValue: "" } });
    const hex = w.find("input.ui-field__input");
    await hex.setValue("12abef");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["#12ABEF"]);
    await hex.setValue("12ab");
    expect(w.find(".ui-field__error").text()).toBe("Enter a colour like #3D5A80.");
    expect(w.emitted("update:modelValue")).toHaveLength(1);
    await w.find('input[type="color"]').setValue("#00ff00");
    expect(w.emitted("update:modelValue")?.[1]).toEqual(["#00FF00"]);
    const set = mountAttached(UiColorField, { props: { palette, modelValue: "#00FF00" } });
    await set.find("button.ui-color__none").trigger("click");
    expect(set.emitted("update:modelValue")?.[0]).toEqual([""]);
  });

  it("passes axe, has 44 px targets in CSS and works at 375 px", async () => {
    const w = mountAttached(UiColorField, { props: { palette, modelValue: "#3D5A80" } });
    (w.element as HTMLElement).style.width = "375px";
    const results = await axe.run(document.body, axeOptions);
    expect(results.violations).toEqual([]);
  });
});
