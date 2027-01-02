import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";

import { UiChangePasswordForm, UiNewPasswordField, UiSignInFlow, UiStepUpDialog, UiTotpSetup } from "../src";
import type { PasskeyEnvironment, SignInApi } from "../src";
import { cleanup, mountAttached, vuetify } from "./helpers";

const ENV: PasskeyEnvironment = { isSecureContext: true, hostname: "app.example", hasPublicKeyCredential: true, hasJsonHelpers: true, hasCredentials: true };
const OPTIONS = { challenge: "YWJj" } as PublicKeyCredentialRequestOptionsJSON;
const global = (): { plugins: unknown[] } => ({ plugins: [vuetify()] });

interface FieldSpec {
  id: string;
  name: string;
  autocomplete: string;
}

function fieldSpecs(root: ParentNode): FieldSpec[] {
  return [...root.querySelectorAll<HTMLInputElement>("input:not([type='hidden']):not([type='radio'])")].map((el) => ({
    id: el.id,
    name: el.name,
    autocomplete: el.getAttribute("autocomplete") ?? "",
  }));
}

function expectFixedIdsAndLabels(root: ParentNode): void {
  const inputs = [...root.querySelectorAll<HTMLInputElement>("input:not([type='hidden']):not([type='radio'])")];
  for (const el of inputs) {
    expect(el.id).not.toBe("");
    expect(el.id).not.toMatch(/^ui-field-/u);
    if (el.getAttribute("aria-hidden") !== "true") {
      expect(root.querySelector(`label[for="${el.id}"]`)).not.toBeNull();
    }
  }
}

function makeApi(overrides: Partial<SignInApi<string>> = {}): SignInApi<string> {
  return {
    password: vi.fn(() => Promise.resolve({ next: "second" as const, pending: "p1", factors: ["totp", "recovery"] as const })),
    passkey: { options: vi.fn(() => Promise.resolve(OPTIONS)), signIn: vi.fn(() => Promise.resolve({ session: "ada" })) },
    second: { totp: vi.fn(() => Promise.resolve({ session: "ada" })), recovery: vi.fn(() => Promise.resolve({ session: "ada" })) },
    ...overrides,
  };
}

afterEach(cleanup);

describe("fixed id, name and autocomplete across shared account forms", () => {
  it("UiSignInFlow password step with passkey autofill", async () => {
    const w = mountAttached(UiSignInFlow, {
      props: { api: makeApi(), errorText: () => "failed", env: ENV },
      global: global(),
    }) as VueWrapper;
    await flushPromises();
    expectFixedIdsAndLabels(w.element);
    expect(fieldSpecs(w.element)).toEqual([
      { id: "sign-in-username", name: "username", autocomplete: "username webauthn" },
      { id: "sign-in-password", name: "password", autocomplete: "current-password" },
    ]);
  });

  it("UiSignInFlow password step without passkeys and with an extra field", async () => {
    const w = mountAttached(UiSignInFlow, {
      props: {
        api: makeApi({ passkey: undefined }),
        errorText: () => "failed",
        env: ENV,
        fields: [{ name: "workspace", label: "Workspace", autocomplete: "organization" }],
      },
      global: global(),
    }) as VueWrapper;
    await flushPromises();
    expectFixedIdsAndLabels(w.element);
    expect(fieldSpecs(w.element)).toEqual([
      { id: "sign-in-field-workspace", name: "workspace", autocomplete: "organization" },
      { id: "sign-in-username", name: "username", autocomplete: "username" },
      { id: "sign-in-password", name: "password", autocomplete: "current-password" },
    ]);
  });

  it("UiSignInFlow second step (totp and recovery)", async () => {
    const w = mountAttached(UiSignInFlow, {
      props: { api: makeApi({ passkey: undefined }), errorText: () => "failed", env: ENV },
      global: global(),
    }) as VueWrapper;
    await flushPromises();
    await w.get('input[name="username"]').setValue("ada@example.test");
    await w.get('input[name="password"]').setValue("correct horse");
    await w.get("form").trigger("submit");
    await flushPromises();
    expectFixedIdsAndLabels(w.element);
    expect(fieldSpecs(w.element)).toEqual([{ id: "sign-in-otp", name: "otp", autocomplete: "one-time-code" }]);

    await w.get('[data-testid="sign-in-method-recovery"]').setValue(true);
    await flushPromises();
    expectFixedIdsAndLabels(w.element);
    expect(fieldSpecs(w.element)).toEqual([{ id: "sign-in-recovery-code", name: "recovery-code", autocomplete: "off" }]);
  });

  it("UiChangePasswordForm", () => {
    const w = mountAttached(UiChangePasswordForm, {
      props: { change: () => Promise.resolve(), errorText: () => "failed", username: "ada@example.test" },
      global: global(),
    }) as VueWrapper;
    expectFixedIdsAndLabels(w.element);
    expect(fieldSpecs(w.element)).toEqual([
      { id: "current-password", name: "current-password", autocomplete: "current-password" },
      { id: "new-password-username", name: "username", autocomplete: "username" },
      { id: "new-password", name: "new-password", autocomplete: "new-password" },
      { id: "new-password-repeat", name: "new-password-repeat", autocomplete: "new-password" },
    ]);
  });

  it("UiNewPasswordField with confirm and without confirm", () => {
    const both = mountAttached(UiNewPasswordField, {
      props: { label: "New password", username: "ada@example.test" },
      global: global(),
    }) as VueWrapper;
    expectFixedIdsAndLabels(both.element);
    const own = fieldSpecs(both.element)[1]?.id ?? "";
    expect(own).toMatch(/^new-password-/u);
    expect(fieldSpecs(both.element)).toEqual([
      { id: `${own}-username`, name: "username", autocomplete: "username" },
      { id: own, name: "new-password", autocomplete: "new-password" },
      { id: `${own}-repeat`, name: "new-password-repeat", autocomplete: "new-password" },
    ]);
    both.unmount();

    const single = mountAttached(UiNewPasswordField, {
      props: { label: "New password", confirm: false },
      attrs: { id: "new-password" },
      global: global(),
    }) as VueWrapper;
    expectFixedIdsAndLabels(single.element);
    expect(fieldSpecs(single.element)).toEqual([{ id: "new-password", name: "new-password", autocomplete: "new-password" }]);
  });

  it("UiTotpSetup", () => {
    const w = mountAttached(UiTotpSetup, {
      props: { qrSvg: "<svg/>", secret: "SECRET", codeId: "totp-code" },
      global: global(),
    }) as VueWrapper;
    expectFixedIdsAndLabels(w.element);
    expect(fieldSpecs(w.element)).toEqual([{ id: "totp-code", name: "otp", autocomplete: "one-time-code" }]);
  });

  it("two of each on one page keep their own ids", () => {
    const two = defineComponent({
      render: () =>
        h("div", [
          h(UiNewPasswordField, { label: "First", username: "ada@example.test" }),
          h(UiNewPasswordField, { label: "Second", username: "ada@example.test" }),
          h(UiTotpSetup, { qrSvg: "<svg/>", secret: "SECRET" }),
          h(UiTotpSetup, { qrSvg: "<svg/>", secret: "SECRET", bare: true }),
        ]),
    });
    const w = mountAttached(two, { global: global() }) as VueWrapper;
    expectFixedIdsAndLabels(w.element);
    const ids = [...w.element.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("UiStepUpDialog (password and totp)", async () => {
    mountAttached(UiStepUpDialog, {
      props: { modelValue: true, methods: ["password", "totp"] },
      global: global(),
    });
    await flushPromises();
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) throw new Error("no dialog");
    expectFixedIdsAndLabels(dialog);
    expect(fieldSpecs(dialog)).toEqual([{ id: "step-up-password", name: "current-password", autocomplete: "current-password" }]);

    dialog.querySelector<HTMLInputElement>('[data-testid="step-up-totp"]')?.click();
    await flushPromises();
    expectFixedIdsAndLabels(dialog);
    expect(fieldSpecs(dialog)).toEqual([{ id: "step-up-otp", name: "otp", autocomplete: "one-time-code" }]);
  });
});
