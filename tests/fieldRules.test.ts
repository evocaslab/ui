import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import { VForm, VTextField } from "vuetify/components";

import { UiDateField, UiSelectField, UiTextField, useFieldRules } from "../src";
import type { UiFieldRule, UiFieldRules } from "../src";
import { focusFirstError } from "../src/dialogs/formKeys";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const required: UiFieldRule<string> = (value) => value !== "" || "Required";

interface Harness {
  valid: boolean | null;
  name: string;
  form: InstanceType<typeof VForm> | null;
}

/** A Vuetify form around one `UiTextField`; `props` go to the field. */
function form(props: Record<string, unknown> = {}, formProps: Record<string, unknown> = {}) {
  const state: Harness = { valid: null, name: "", form: null };
  const name = ref("");
  const fieldProps = ref<Record<string, unknown>>({ label: "Name", rules: [required], ...props });
  const element = ref<InstanceType<typeof VForm> | null>(null);
  const Host = defineComponent(() => () =>
    h(
      VForm,
      {
        ref: element,
        ...formProps,
        "onUpdate:modelValue": (value: boolean | null) => {
          state.valid = value;
        },
      },
      {
        default: () =>
          h(UiTextField, {
            label: "Name",
            ...fieldProps.value,
            modelValue: name.value,
            "onUpdate:modelValue": (value: string) => {
              name.value = value;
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
  return { wrapper, state, name, fieldProps, api };
}

describe("rules in a Vuetify form", () => {
  it("registers: validate() fails with the input's id, then passes", async () => {
    const { wrapper, state, api } = form();
    await flushPromises();
    // Untouched: no message, validity unknown.
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
    expect(state.valid).toBeNull();
    const result = await api().validate();
    await flushPromises();
    const input = wrapper.get("input");
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([{ id: input.element.id, errorMessages: ["Required"] }]);
    expect(wrapper.get(".ui-field__error").text()).toBe("Required");
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(input.attributes("aria-describedby")).toContain(`${input.element.id}-error`);
    await focusFirstError(api());
    expect(document.activeElement).toBe(input.element);
    await input.setValue("Ada");
    await flushPromises();
    expect(state.valid).toBe(true);
    expect((await api().validate()).valid).toBe(true);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("focuses a failing Vuetify field that has a name, which the form reports instead of the input's id", async () => {
    const element = ref<InstanceType<typeof VForm> | null>(null);
    const Host = defineComponent(() => () =>
      h(
        VForm,
        { ref: element },
        {
          default: () => [
            h(VTextField, { label: "Company", modelValue: "ok" }),
            h(VTextField, { label: "Name", name: "full-name", modelValue: "", rules: [(value: string) => value !== "" || "Required"] }),
          ],
        },
      ),
    );
    const wrapper = mountAttached(Host, { global: { plugins: [vuetify()] } });
    await flushPromises();
    await focusFirstError(element.value);
    expect(document.activeElement).toBe(wrapper.get('input[name="full-name"]').element);
  });

  it("reset() empties the field and forgets the message; resetValidation() keeps the value", async () => {
    const { wrapper, name, api } = form();
    await wrapper.get("input").setValue("Ada");
    api().resetValidation();
    await flushPromises();
    expect(name.value).toBe("Ada");
    api().reset();
    await flushPromises();
    expect(name.value).toBe("");
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
  });

  it("validates on blur only with validate-on blur, and on submit only with submit", async () => {
    const blur = form({}, { validateOn: "blur" });
    await blur.wrapper.get("input").setValue("a");
    await blur.wrapper.get("input").setValue("");
    await flushPromises();
    expect(blur.wrapper.find(".ui-field__error").exists()).toBe(false);
    await blur.wrapper.get("input").trigger("focusout");
    await flushPromises();
    expect(blur.wrapper.get(".ui-field__error").text()).toBe("Required");
    cleanup();
    const submit = form({ validateOn: "submit" });
    await submit.wrapper.get("input").setValue("a");
    await submit.wrapper.get("input").setValue("");
    await submit.wrapper.get("input").trigger("focusout");
    await flushPromises();
    expect(submit.wrapper.find(".ui-field__error").exists()).toBe(false);
    expect((await submit.api().validate()).valid).toBe(false);
  });

  it("an outside error wins and fails the form; rules=[] joins without failing", async () => {
    const { wrapper, state, fieldProps, api } = form({ rules: [] });
    await flushPromises();
    expect((await api().validate()).valid).toBe(true);
    fieldProps.value = { rules: [], error: "Taken" };
    await flushPromises();
    expect(state.valid).toBe(false);
    expect(wrapper.get(".ui-field__error").text()).toBe("Taken");
  });

  it("validate() counts an outside error, also with rules=[]", async () => {
    for (const rules of [[], [required]]) {
      const { wrapper, api } = form({ rules, error: "Taken" });
      await wrapper.get("input").setValue("Ada");
      await flushPromises();
      const result = await api().validate();
      expect(result.valid).toBe(false);
      expect(result.errors.map((item) => item.errorMessages)).toEqual([["Taken"]]);
      cleanup();
    }
  });

  it("a field without rules stays out of the form", async () => {
    const { state, api } = form({ rules: undefined, error: "Taken" });
    await flushPromises();
    expect(state.valid).toBeNull();
    expect((await api().validate()).valid).toBe(true);
  });

  it("UiSelectField and UiDateField register too", async () => {
    const element = ref<InstanceType<typeof VForm> | null>(null);
    const Host = defineComponent(() => () =>
      h(
        VForm,
        { ref: element },
        {
          default: () => [
            h(UiSelectField, { label: "Unit", options: [{ value: "g", title: "g" }], rules: [(value: unknown) => value !== "" || "Pick a unit"] }),
            h(UiDateField, { label: "Day", calendar: true, rules: [required] }),
          ],
        },
      ),
    );
    const wrapper = mountAttached(Host, { global: { plugins: [vuetify()] } });
    const result = await element.value?.validate();
    await flushPromises();
    expect(result?.errors.map((item) => item.errorMessages)).toEqual([["Pick a unit"], ["Required"]]);
    expect(result?.errors.map((item) => item.id)).toEqual([wrapper.get("select").element.id, wrapper.get("input").element.id]);
    await wrapper.get("select").setValue("g");
    await wrapper.get("input").setValue("2026-05-01");
    await flushPromises();
    expect((await element.value?.validate())?.valid).toBe(true);
  });

  it("leaving a date field for its own calendar does not validate", async () => {
    const wrapper = mountAttached(UiDateField, { props: { label: "Day", calendar: true, rules: [required], validateOn: "blur" }, global: { plugins: [vuetify()] } });
    // Touched first: leaving a field that nobody changed never shows an error.
    await wrapper.get("input").setValue("2026-05-01");
    await wrapper.get("input").setValue("");
    await wrapper.get('button[aria-haspopup="dialog"]').trigger("click");
    await flushPromises();
    const day = document.querySelector("[data-ui-field-popup] button");
    wrapper.get("input").element.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: day }));
    await flushPromises();
    expect(wrapper.find(".ui-field__error").exists()).toBe(false);
    wrapper.get("input").element.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
    await flushPromises();
    expect(wrapper.get(".ui-field__error").text()).toBe("Required");
  });
});

describe("useFieldRules without a form", () => {
  function mountRules(rules: UiFieldRule<string>[], options: Parameters<typeof useFieldRules>[2] = {}) {
    const value = ref("");
    let api: UiFieldRules | undefined;
    const Host = defineComponent(() => {
      api = useFieldRules(value, rules, options);
      return () => h("p", api?.error.value);
    });
    const wrapper = mountAttached(Host);
    if (api === undefined) throw new Error("not set up");
    return { wrapper, value, api };
  }

  it("shows the first failing rule after the value changed; validate() resolves the failures", async () => {
    const { value, api } = mountRules([required, (text) => text.length > 1 || "Too short"]);
    await flushPromises();
    expect(api.error.value).toBeUndefined();
    await expect(api.validate()).resolves.toEqual(["Required"]);
    value.value = "a";
    await flushPromises();
    expect(api.messages.value).toEqual(["Too short"]);
    value.value = "ab";
    await flushPromises();
    expect(api.invalid.value).toBe(false);
    await api.resetValidation();
    expect(api.messages.value).toEqual([]);
  });

  it("false marks without a message, a bare string is a message", async () => {
    const silent = mountRules([false]);
    await expect(silent.api.validate()).resolves.toEqual([""]);
    expect([silent.api.invalid.value, silent.api.messages.value]).toEqual([true, []]);
    const text = mountRules(["Never"]);
    await expect(text.api.validate()).resolves.toEqual(["Never"]);
  });

  it("a slow async rule does not overwrite the answer for a newer value", async () => {
    const pending = new Map<string, (result: boolean | string) => void>();
    const { value, api } = mountRules([
      (text) =>
        new Promise<boolean | string>((resolve) => {
          pending.set(text, resolve);
        }),
    ]);
    value.value = "old";
    await flushPromises();
    value.value = "new";
    await flushPromises();
    pending.get("new")?.(true);
    pending.get("old")?.("Taken");
    await flushPromises();
    expect(api.messages.value).toEqual([]);
  });

  /** A rule that answers when the test says so, for the value it was asked about. */
  function deferred() {
    const pending = new Map<string, (result: boolean | string) => void>();
    const rule: UiFieldRule<string> = (text) =>
      new Promise<boolean | string>((resolve) => {
        pending.set(text, resolve);
      });
    const answer = async (text: string, result: boolean | string): Promise<void> => {
      const resolve = pending.get(text);
      if (resolve === undefined) throw new Error(`the rule was not asked about "${text}"`);
      pending.delete(text);
      resolve(result);
      await flushPromises();
    };
    return { rule, answer };
  }

  it.each(["input", "submit"])("validate() resolves for the value changed while a rule was pending (validate-on %s)", async (validateOn) => {
    const { rule, answer } = deferred();
    const { value, api } = mountRules([rule], { validateOn });
    await answer("", true);
    value.value = "old";
    await flushPromises();
    const result = api.validate();
    value.value = "new";
    await flushPromises();
    await answer("old", true);
    await answer("new", "Taken");
    await expect(result).resolves.toEqual(["Taken"]);
    expect(api.messages.value).toEqual(["Taken"]);
  });

  it("validate() still answers when the messages are reset while a rule is pending", async () => {
    const { rule, answer } = deferred();
    const { value, api } = mountRules([rule], { validateOn: "lazy" });
    value.value = "a";
    await flushPromises();
    const result = api.validate();
    await api.resetValidation();
    await answer("a", "Taken");
    await answer("a", "Taken");
    await expect(result).resolves.toEqual(["Taken"]);
    expect(api.messages.value).toEqual([]);
  });
});
