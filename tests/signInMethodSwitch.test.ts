import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_SHELL_TEXT, UiSignInMethodSwitch } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const mount = (props: Record<string, unknown>) => mountAttached(UiSignInMethodSwitch, { props });
const ALL = ["passkey", "totp", "recovery"];

describe("UiSignInMethodSwitch", () => {
  it("renders one radio per method, in the given order, with its label", () => {
    const wrapper = mount({ methods: ["recovery", "passkey", "totp"], modelValue: "totp" });
    const radios = wrapper.findAll<HTMLInputElement>("input[type=radio]");
    expect(radios.map((radio) => radio.element.value)).toEqual(["recovery", "passkey", "totp"]);
    expect(wrapper.findAll("label").map((label) => label.text())).toEqual([
      DEFAULT_SHELL_TEXT.factorRecovery,
      DEFAULT_SHELL_TEXT.factorPasskey,
      DEFAULT_SHELL_TEXT.factorTotp,
    ]);
    expect(radios[2]?.element.checked).toBe(true);
  });

  it("is a fieldset with a legend (the shell text, or the legend prop)", () => {
    expect(mount({ methods: ALL }).get("fieldset legend").text()).toBe(DEFAULT_SHELL_TEXT.factorMethod);
    cleanup();
    expect(mount({ methods: ALL, legend: "Verify with" }).get("fieldset legend").text()).toBe("Verify with");
  });

  it("updates v-model when another method is chosen", async () => {
    const wrapper = mount({ methods: ALL, modelValue: "passkey" });
    await wrapper.get("[data-testid=sign-in-method-recovery]").setValue(true);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["recovery"]);
  });

  it("is one native radio group, so the arrow keys move between the methods", async () => {
    const wrapper = mount({ methods: ALL, modelValue: "passkey" });
    const radios = wrapper.findAll<HTMLInputElement>("input[type=radio]");
    // One shared name makes them one group: the browser moves focus and the choice with the arrow keys and keeps a
    // single tab stop. jsdom does not run that default action, so the test checks the group and the change it fires.
    expect(new Set(radios.map((radio) => radio.element.name)).size).toBe(1);
    expect(radios[0]?.element.name).not.toBe("");
    radios[0]?.element.focus();
    expect(document.activeElement).toBe(radios[0]?.element);
    await radios[1]?.setValue(true);
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual(["totp"]);
    expect(radios.filter((radio) => radio.element.checked)).toHaveLength(1);
  });

  it("renders nothing with one method or none", () => {
    expect(mount({ methods: ["totp"], modelValue: "totp" }).find("fieldset").exists()).toBe(false);
    cleanup();
    expect(mount({ methods: [] }).find("input").exists()).toBe(false);
  });

  it("disables every radio when disabled", () => {
    const radios = mount({ methods: ALL, disabled: true }).findAll<HTMLInputElement>("input");
    expect(radios.every((radio) => radio.element.disabled)).toBe(true);
  });

  it("passes axe", async () => {
    mount({ methods: ALL, modelValue: "totp" });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});
