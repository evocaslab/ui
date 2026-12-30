import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiNewPasswordField } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

describe("UiNewPasswordField", () => {
  it("adds a hidden username input for password managers only when `username` is given", () => {
    const none = mountAttached(UiNewPasswordField, { props: { label: "New password" }, global: { plugins: [vuetify()] } });
    expect(none.find("input[autocomplete=username]").exists()).toBe(false);
    const w = mountAttached(UiNewPasswordField, { props: { label: "New password", username: "ann@example.org" }, global: { plugins: [vuetify()] } });
    const hidden = w.find("input[autocomplete=username]");
    expect((hidden.element as HTMLInputElement).value).toBe("ann@example.org");
    expect(hidden.attributes("aria-hidden")).toBe("true");
    expect(hidden.attributes("tabindex")).toBe("-1");
    expect(hidden.attributes("readonly")).toBeDefined();
  });

  it("shows a strength meter with the level in text only when `meter` is set", async () => {
    const none = mountAttached(UiNewPasswordField, { props: { label: "New password" }, global: { plugins: [vuetify()] } });
    expect(none.find("progress").exists()).toBe(false);
    const w = mountAttached(UiNewPasswordField, { props: { label: "New password", minLength: 8, meter: true }, global: { plugins: [vuetify()] } });
    expect(w.text()).toContain("Strength: very weak");
    await w.findAll("input")[0]?.setValue("abcdefgh");
    expect(w.text()).toContain("Strength: weak");
    await w.findAll("input")[0]?.setValue("Abcdefgh12!x");
    expect(w.text()).toContain("Strength: strong");
    expect(w.find("progress").attributes("value")).toBe("4");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("rates a common password or one containing the username as very weak, with a note", async () => {
    const w = mountAttached(UiNewPasswordField, {
      props: { label: "New password", minLength: 8, meter: true, username: "ann@example.org", commonPasswords: ["Password123!x"] },
      global: { plugins: [vuetify()] },
    });
    await w.findAll("input")[1]?.setValue("Password123!x");
    expect(w.text()).toContain("Strength: very weak (This password is common or contains the account name.)");
    await w.findAll("input")[1]?.setValue("Xx-ANN@example.org-9!");
    expect(w.text()).toContain("Strength: very weak");
    await w.findAll("input")[1]?.setValue("Abcdefgh12!x");
    expect(w.text()).toContain("Strength: strong");
    expect(w.text()).not.toContain("common or contains");
  });

  it("lists rules with met / not met in text, links them to the field and reports validity", async () => {
    const w = mountAttached(UiNewPasswordField, { props: { label: "New password", minLength: 8, requireDigit: true }, global: { plugins: [vuetify()] } });
    const [first, second] = w.findAll("input");
    expect(first?.attributes("autocomplete")).toBe("new-password");
    const rules = document.getElementById(first?.attributes("aria-describedby") ?? "");
    expect(rules?.textContent).toContain("At least 8 characters: not met");
    expect(rules?.textContent).toContain("At least one digit: not met");

    await first?.setValue("abcdefg1");
    expect(rules?.textContent).toContain("At least 8 characters: met");
    expect(rules?.textContent).toContain("At least one digit: met");
    expect(w.emitted("valid")).toBeUndefined();

    await second?.setValue("abc");
    expect(second?.attributes("aria-invalid")).toBe("true");
    expect(w.text()).toContain("The passwords do not match.");
    await second?.setValue("abcdefg1");
    expect(second?.attributes("aria-invalid")).toBeUndefined();
    expect(w.emitted("valid")).toEqual([[true]]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
    // A form that saves on `valid` must hear when the pair stops being valid.
    await second?.setValue("abcdefg2");
    expect(w.emitted("valid")).toEqual([[true], [false]]);
  });

  it("works without the repeat field, with a hint and attributes on the one input", async () => {
    const w = mountAttached(UiNewPasswordField, { props: { label: "New", confirm: false, hint: "Pick a long one", name: "new-password" }, global: { plugins: [vuetify()] } });
    expect(w.findAll("input")).toHaveLength(1);
    expect(w.find("input").attributes("name")).toBe("new-password");
    expect(w.text()).toContain("Pick a long one");
    await w.find("input").setValue("a".repeat(12));
    expect(w.emitted("valid")).toEqual([[true]]);
  });

  it("forwards required and its label mark to the repeat field when set, and omits both when unset", async () => {
    for (const value of [true, ""]) {
      const w = mountAttached(UiNewPasswordField, {
        props: { label: "New password", confirm: true },
        attrs: { required: value },
        global: { plugins: [vuetify()] },
      });
      const inputs = w.findAll("input");
      const labels = w.findAll("label");
      expect(inputs).toHaveLength(2);
      expect(labels).toHaveLength(2);
      expect(inputs.map((input) => input.element.required)).toEqual([true, true]);
      expect(inputs.map((input) => input.attributes("required"))).toEqual(["", ""]);
      expect(labels.map((label) => label.attributes("data-required"))).toEqual(["required", "required"]);
      if (value === true) expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
      w.unmount();
    }

    for (const attrs of [{}, { required: false }]) {
      const w = mountAttached(UiNewPasswordField, {
        props: { label: "New password", confirm: true },
        attrs,
        global: { plugins: [vuetify()] },
      });
      const inputs = w.findAll("input");
      const labels = w.findAll("label");
      expect(inputs).toHaveLength(2);
      expect(labels).toHaveLength(2);
      expect(inputs.map((input) => input.element.required)).toEqual([false, false]);
      expect(inputs.map((input) => input.attributes("required"))).toEqual([undefined, undefined]);
      expect(labels.map((label) => label.attributes("data-required"))).toEqual([undefined, undefined]);
      w.unmount();
    }
  });
});
