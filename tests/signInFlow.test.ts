import { flushPromises } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createStepUp, missingShellText, UiPasskeyEnrol, UiRecoveryCodesStep, UiSignInFlow, UiStepUpHost, UiTotpEnrol, uiShellConfigKey } from "../src";
import type { PasskeyEnvironment, ShellConfig, ShellText, SignInApi } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

const QR = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>';
const ENV: PasskeyEnvironment = { isSecureContext: true, hostname: "app.example", hasPublicKeyCredential: true, hasJsonHelpers: true, hasCredentials: true };
const OPTIONS = { challenge: "YWJj" } as PublicKeyCredentialRequestOptionsJSON;
const CREATION = { challenge: "YWJj", rp: { name: "App" }, user: { id: "YQ", name: "a", displayName: "A" }, pubKeyCredParams: [] } as PublicKeyCredentialCreationOptionsJSON;
const global = (): { plugins: unknown[] } => ({ plugins: [vuetify()] });

class FakeCredential {
  static parseRequestOptionsFromJSON = (options: unknown): unknown => options;
  static parseCreationOptionsFromJSON = (options: unknown): unknown => options;
  toJSON(): Record<string, unknown> {
    return { id: "key" };
  }
}

function stubPasskeys(refusal?: Error): void {
  const answer = (): Promise<FakeCredential> => (refusal ? Promise.reject(refusal) : Promise.resolve(new FakeCredential()));
  vi.stubGlobal("PublicKeyCredential", FakeCredential);
  Object.defineProperty(navigator, "credentials", { configurable: true, value: { get: answer, create: answer } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "credentials");
});

const errorText = (error: unknown): string => (error instanceof Error ? error.message : "failed");
const done = (recoveryCodes?: string[]) => Promise.resolve({ session: "ada", recoveryCodes });

function api(overrides: Partial<SignInApi<string>> = {}): SignInApi<string> {
  return {
    password: vi.fn(() => Promise.resolve({ next: "second" as const, pending: "p1", factors: ["totp", "recovery", "passkey"] as const })),
    passkey: { options: vi.fn(() => Promise.resolve(OPTIONS)), signIn: vi.fn(() => done()) },
    second: { totp: vi.fn(() => done()), recovery: vi.fn(() => done()), passkey: { options: vi.fn(() => Promise.resolve(OPTIONS)), signIn: vi.fn(() => done()) } },
    enrol: {
      totp: { start: vi.fn(() => Promise.resolve({ secret: "SECRET", qrSvg: QR })), confirm: vi.fn(() => done(["aaaa-bbbb"])) },
      passkey: { options: vi.fn(() => Promise.resolve(CREATION)), register: vi.fn(() => done()) },
    },
    ...overrides,
  };
}

function flow(calls: SignInApi<string>, props: Record<string, unknown> = {}): VueWrapper {
  return mountAttached(UiSignInFlow, { props: { api: calls, errorText, env: ENV, ...props }, global: global() }) as VueWrapper;
}

const heading = (w: VueWrapper): string => w.get("h1").text();
const input = (w: VueWrapper, name: string) => w.get<HTMLInputElement>(`input[name="${name}"]`);
const violations = async (w: VueWrapper) => (await axe.run(w.element as HTMLElement, axeOptions)).violations;
const click = async (w: VueWrapper, testid: string): Promise<void> => {
  await w.get(`[data-testid="${testid}"]`).trigger("click");
  await flushPromises();
};
async function submit(w: VueWrapper, selector = "form"): Promise<void> {
  await w.get(selector).trigger("submit");
  await flushPromises();
}
async function password(w: VueWrapper): Promise<void> {
  await input(w, "username").setValue(" ada@example.test ");
  await input(w, "password").setValue("correct horse");
  await submit(w);
}

describe("UiSignInFlow", () => {
  it("signs in with a password and a code, with the focus on each step's first field", async () => {
    const calls = api();
    const w = flow(calls);
    await flushPromises();
    expect(heading(w)).toBe("Sign in");
    expect(document.activeElement).toBe(input(w, "username").element);
    expect(await violations(w)).toEqual([]);
    await password(w);
    expect(calls.password).toHaveBeenCalledWith({ identifier: "ada@example.test", password: "correct horse", fields: {} });
    expect(heading(w)).toBe("Second step");
    expect(document.activeElement).toBe(input(w, "otp").element);
    expect(await violations(w)).toEqual([]);
    await input(w, "otp").setValue("123456");
    await input(w, "otp").trigger("keydown", { key: "Enter", ctrlKey: true });
    await flushPromises();
    expect(calls.second?.totp).toHaveBeenCalledWith("p1", "123456");
    expect(w.emitted("done")).toEqual([["ada"]]);
  });

  it("signs in with a pasted code containing a space, and explains a wrong length while keeping focus", async () => {
    const calls = api();
    const w = flow(calls);
    await password(w);
    const otp = input(w, "otp");
    expect(otp.attributes("maxlength")).toBeUndefined();
    await otp.setValue("12345");
    await submit(w);
    expect(calls.second?.totp).not.toHaveBeenCalled();
    expect(w.text()).toContain("Enter 6 digits.");
    expect(document.activeElement).toBe(otp.element);
    await otp.setValue("123 456");
    await submit(w);
    expect(calls.second?.totp).toHaveBeenCalledWith("p1", "123456");
    expect(w.emitted("done")).toEqual([["ada"]]);
  });

  it("offers the other ways as a radio group and takes a recovery code or a key", async () => {
    stubPasskeys();
    const calls = api();
    const w = flow(calls);
    await password(w);
    expect(w.findAll('input[type="radio"]')).toHaveLength(3);
    // Native radios of one name: the browser gives the arrow keys.
    expect(new Set(w.findAll('input[type="radio"]').map((radio) => radio.attributes("name"))).size).toBe(1);
    await w.get('[data-testid="sign-in-method-recovery"]').setValue(true);
    await input(w, "recovery-code").setValue("aaaa-bbbb");
    await submit(w);
    expect(calls.second?.recovery).toHaveBeenCalledWith("p1", "aaaa-bbbb");
    await w.get('[data-testid="sign-in-method-passkey"]').setValue(true);
    await submit(w);
    expect(calls.second?.passkey?.signIn).toHaveBeenCalledWith("p1", { id: "key" });
  });

  it("asks for the needed field before a passkey, then signs in with it", async () => {
    stubPasskeys();
    const calls = api();
    const w = flow(calls, { fields: [{ name: "workspace", label: "Workspace", neededForPasskey: true }] });
    await click(w, "passkey-sign-in");
    expect(w.text()).toContain("Fill in “Workspace” first.");
    expect(calls.passkey?.options).not.toHaveBeenCalled();
    await input(w, "workspace").setValue("north");
    await click(w, "passkey-sign-in");
    expect(calls.passkey?.signIn).toHaveBeenCalledWith({ id: "key" }, { workspace: "north" });
    expect(w.emitted("done")).toEqual([["ada"]]);
  });

  it("says a cancelled prompt was cancelled, not that something failed", async () => {
    stubPasskeys(new DOMException("closed", "NotAllowedError"));
    const w = flow(api());
    await click(w, "passkey-sign-in");
    expect(w.find('[data-testid="passkey-cancelled"]').exists()).toBe(true);
    expect(w.find('[role="alert"]').exists()).toBe(false);
  });

  it("shows the app's sentence for a refusal, and no passkey button without passkey calls", async () => {
    const w = flow(api({ passkey: undefined, password: () => Promise.reject(new Error("Wrong password.")) }));
    expect(w.find('[data-testid="passkey-sign-in"]').exists()).toBe(false);
    await password(w);
    expect(w.get('[role="alert"]').text()).toBe("Wrong password.");
    expect(await violations(w)).toEqual([]);
  });

  it("starts over when the pending sign-in has expired, and on Start again", async () => {
    const second = { totp: () => Promise.reject(new Error("expired")) };
    const w = flow(api({ second }), { isExpired: (error: unknown) => errorText(error) === "expired", notice: "Your session ended." });
    expect(w.get('[data-testid="sign-in-notice"]').text()).toBe("Your session ended.");
    await password(w);
    expect(w.findAll('input[type="radio"]')).toHaveLength(0);
    await input(w, "otp").setValue("123456");
    await submit(w);
    expect(heading(w)).toBe("Sign in");
    expect(w.get('[data-testid="sign-in-notice"]').text()).toContain("took too long");
    await password(w);
    await click(w, "sign-in-restart");
    expect(w.get('[data-testid="sign-in-notice"]').text()).toBe("Your session ended.");
  });

  it("enrols an authenticator app, then shows the codes before done", async () => {
    const calls = api({ password: () => Promise.resolve({ next: "enrol", pending: "p2" }) });
    const w = flow(calls);
    await password(w);
    expect(heading(w)).toBe("Set up a second factor");
    expect(document.activeElement).toBe(w.get("h1").element);
    expect(await violations(w)).toEqual([]);
    await click(w, "enrol-totp");
    expect(calls.enrol?.totp?.start).toHaveBeenCalledWith("p2");
    expect(document.activeElement).toBe(w.get("h1").element);
    expect(await violations(w)).toEqual([]);
    await input(w, "otp").setValue("123456");
    await submit(w, "form.ui-totp");
    expect(heading(w)).toBe("Save your recovery codes");
    expect(document.activeElement).toBe(w.get("h1").element);
    expect(w.emitted("done")).toBeUndefined();
    expect(await violations(w)).toEqual([]);
    await click(w, "codes-done");
    expect(w.emitted("done")).toEqual([["ada"]]);
  });

  it("enrols a security key and offers only the kinds asked for", async () => {
    stubPasskeys();
    const calls = api({ password: () => Promise.resolve({ next: "enrol", pending: "p2" }) });
    const w = flow(calls, { enrolKinds: ["securityKey"] });
    await password(w);
    expect(w.find('[data-testid="enrol-totp"]').exists()).toBe(false);
    await click(w, "enrol-securityKey");
    await w.get("form.ui-passkey input").setValue("Desk key");
    await submit(w, "form.ui-passkey");
    expect(calls.enrol?.passkey?.register).toHaveBeenCalledWith("p2", "securityKey", { name: "Desk key", credential: { id: "key" } });
    expect(w.emitted("done")).toEqual([["ada"]]);
  });
});

// The global that `stubConditional` stubs: a credential must be one of its instances to be read.
class ConditionalCredential extends FakeCredential {
  static isConditionalMediationAvailable = vi.fn(() => Promise.resolve(true));
}

describe("UiSignInFlow passkey autofill (conditional mediation)", () => {
  function stubConditional(getImpl: (options?: CredentialRequestOptions) => Promise<FakeCredential>): void {
    ConditionalCredential.isConditionalMediationAvailable = vi.fn(() => Promise.resolve(true));
    vi.stubGlobal("PublicKeyCredential", ConditionalCredential);
    Object.defineProperty(navigator, "credentials", {
      configurable: true,
      value: { get: vi.fn(getImpl), create: vi.fn(() => Promise.resolve(new ConditionalCredential())) },
    });
  }

  it("offers conditional passkey autofill in the username field and signs in when picked", async () => {
    let seen: CredentialRequestOptions | undefined;
    stubConditional((options) => {
      seen = options;
      return Promise.resolve(new ConditionalCredential());
    });
    const calls = api();
    const w = flow(calls);
    await flushPromises();
    expect(input(w, "username").attributes("autocomplete")).toBe("username webauthn");
    expect(seen?.mediation).toBe("conditional");
    expect(seen?.signal).toBeInstanceOf(AbortSignal);
    expect(calls.passkey?.signIn).toHaveBeenCalledWith({ id: "key" }, {});
    expect(w.emitted("done")).toEqual([["ada"]]);
  });

  it("cancels conditional autofill cleanly when the user submits a password", async () => {
    let signal: AbortSignal | undefined;
    stubConditional((options) => {
      signal = options?.signal;
      return new Promise(() => undefined);
    });
    const w = flow(api());
    await flushPromises();
    expect(signal?.aborted).toBe(false);
    await password(w);
    expect(signal?.aborted).toBe(true);
    expect(w.find('[role="alert"]').exists()).toBe(false);
  });

  it("cancels conditional autofill before opening the passkey button prompt", async () => {
    const signals: (AbortSignal | undefined)[] = [];
    stubConditional((options) => {
      signals.push(options?.signal);
      if (options?.mediation === "conditional") return new Promise(() => undefined);
      return Promise.resolve(new ConditionalCredential());
    });
    const calls = api();
    const w = flow(calls);
    await flushPromises();
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);
    await click(w, "passkey-sign-in");
    expect(signals[0]?.aborted).toBe(true);
    expect(signals).toHaveLength(2);
    expect(signals[1]).toBeUndefined();
    expect(w.emitted("done")).toEqual([["ada"]]);
  });

  it("cancels conditional autofill on unmount", async () => {
    let signal: AbortSignal | undefined;
    stubConditional((options) => {
      signal = options?.signal;
      return new Promise(() => undefined);
    });
    const w = flow(api());
    await flushPromises();
    expect(signal?.aborted).toBe(false);
    w.unmount();
    expect(signal?.aborted).toBe(true);
  });

  it("does not start conditional autofill when an extra field is needed for passkeys", async () => {
    stubConditional(() => Promise.resolve(new ConditionalCredential()));
    const calls = api();
    const w = flow(calls, { fields: [{ name: "workspace", label: "Workspace", neededForPasskey: true }] });
    await flushPromises();
    expect(input(w, "username").attributes("autocomplete")).toBe("username");
    expect(calls.passkey?.options).not.toHaveBeenCalled();
  });

  it("offers autofill again after a refused password", async () => {
    const signals: (AbortSignal | undefined)[] = [];
    stubConditional((options) => {
      signals.push(options?.signal);
      return new Promise(() => undefined);
    });
    const w = flow(api({ password: vi.fn(() => Promise.reject(new Error("Wrong password."))) }));
    await flushPromises();
    await password(w);
    expect(signals.map((signal) => signal?.aborted)).toEqual([true, false]);
    expect(w.get('[role="alert"]').text()).toBe("Wrong password.");
  });

  it("does not start autofill when a password is sent before the browser has answered", async () => {
    stubConditional(() => new Promise(() => undefined));
    let answer: (available: boolean) => void = () => undefined;
    Object.assign(PublicKeyCredential, { isConditionalMediationAvailable: () => new Promise<boolean>((resolve) => (answer = resolve)) });
    const calls = api();
    const w = flow(calls);
    await password(w);
    answer(true);
    await flushPromises();
    expect(calls.passkey?.options).not.toHaveBeenCalled();
  });

  it("shows an alert if the server rejects a passkey picked from autofill", async () => {
    // The person picks once; the request offered after the refusal waits for the next pick.
    let picks = 0;
    stubConditional(() => (picks++ === 0 ? Promise.resolve(new ConditionalCredential()) : new Promise(() => undefined)));
    const calls = api({
      passkey: {
        options: vi.fn(() => Promise.resolve(OPTIONS)),
        signIn: vi.fn(() => Promise.reject(new Error("Unknown passkey."))),
      },
    });
    const w = flow(calls);
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toBe("Unknown passkey.");
  });
});

describe("UiSignInFlow field labels", () => {
  async function labels(text: Partial<ShellText>): Promise<{ first: string; second: string; config: ShellConfig }> {
    const config: ShellConfig = { text };
    const w = mountAttached(UiSignInFlow, {
      props: { api: api(), errorText, env: ENV },
      global: { ...global(), provide: { [uiShellConfigKey as symbol]: config } },
    }) as VueWrapper;
    const first = w.text();
    await password(w);
    return { first, second: w.text(), config };
  }

  it("words the password field and the second-step code by their own keys", async () => {
    const { first, second } = await labels({ signInPassword: "Your password", secondCode: "Sign-in code", credMethodPassword: "By password", totpCode: "Setup code" });
    expect(first).toContain("Your password");
    expect(first).not.toContain("By password");
    expect(second).toContain("Sign-in code");
    expect(second).not.toContain("Setup code");
  });

  it("keeps an app's override of the key each one used before", async () => {
    const { first, second, config } = await labels({ credMethodPassword: "Пароль", totpCode: "Код" });
    expect(first).toContain("Пароль");
    expect(second).toContain("Код");
    expect(missingShellText(config, ["signInPassword", "secondCode"])).toEqual([]);
  });

  it("shows the same English wording as before", async () => {
    const { first, second } = await labels({});
    expect(first).toContain("Password");
    expect(second).toContain("6-digit code");
  });

  it("reads an app field's hint with the field", () => {
    const w = mountAttached(UiSignInFlow, {
      props: { api: api(), errorText, env: ENV, fields: [{ name: "team", label: "Team", hint: "The short name from your invitation" }] },
      global: global(),
    }) as VueWrapper;
    const input = w.get('input[name="team"]');
    const hint = document.getElementById(input.attributes("aria-describedby") ?? "");
    expect(hint?.textContent).toBe("The short name from your invitation");
  });
});

describe("enrolment pieces on their own", () => {
  it("UiTotpEnrol offers Try again when the secret cannot be fetched", async () => {
    const start = vi.fn().mockRejectedValueOnce(new Error("Offline.")).mockResolvedValue({ secret: "S", qrSvg: QR });
    const w = mountAttached(UiTotpEnrol, { props: { start, confirm: () => Promise.resolve(), errorText }, global: global() }) as VueWrapper;
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toBe("Offline.");
    expect(w.emitted("failed")).toHaveLength(1);
    await click(w, "totp-retry");
    await input(w, "otp").setValue("123456");
    await submit(w);
    expect(w.emitted("enrolled")).toHaveLength(1);
  });

  it("UiPasskeyEnrol shows a failure and registers on the next try", async () => {
    stubPasskeys();
    const register = vi.fn().mockRejectedValueOnce(new Error("Taken.")).mockResolvedValue(undefined);
    const w = mountAttached(UiPasskeyEnrol, { props: { options: () => Promise.resolve(CREATION), register, errorText, env: ENV }, global: global() }) as VueWrapper;
    await w.get("input").setValue("Laptop");
    await submit(w);
    expect(w.get('[role="alert"]').text()).toBe("Taken.");
    expect(await violations(w)).toEqual([]);
    await w.get("input").setValue("Laptop");
    await submit(w);
    expect(register).toHaveBeenLastCalledWith("Laptop", { id: "key" });
    expect(w.emitted("enrolled")).toHaveLength(1);
  });

  it("UiRecoveryCodesStep focuses its heading at the asked level", () => {
    const w = mountAttached(UiRecoveryCodesStep, { props: { codes: ["a-b"], level: "h2" }, global: global() }) as VueWrapper;
    expect(document.activeElement).toBe(w.get("h2").element);
  });
});

describe("createStepUp and UiStepUpHost", () => {
  const dialog = (): HTMLElement | null => document.querySelector('[role="dialog"]');
  const type = async (selector: string, value: string): Promise<void> => {
    const field = document.querySelector<HTMLInputElement>(selector);
    if (!field) throw new Error(`no ${selector}`);
    field.value = value;
    field.dispatchEvent(new Event("input"));
    await flushPromises();
  };
  const send = async (): Promise<void> => {
    document.querySelector('[role="dialog"] form')?.dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
  };

  it("shares one dialog between waiting requests, keeps it open on a refusal and answers true", async () => {
    const methods = vi.fn(() => Promise.resolve(["totp"] as const));
    const stepUp = createStepUp(methods);
    const totp = vi.fn().mockRejectedValueOnce(new Error("Wrong code.")).mockResolvedValue(undefined);
    mountAttached(UiStepUpHost, { props: { stepUp, prove: { totp }, errorText }, global: global() });
    const first = stepUp.request();
    const second = stepUp.request();
    await flushPromises();
    expect(methods).toHaveBeenCalledTimes(1);
    expect(dialog()).not.toBeNull();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    await type('[role="dialog"] input[name="otp"]', "000000");
    await send();
    expect(dialog()?.textContent).toContain("Wrong code.");
    await type('[role="dialog"] input[name="otp"]', "123456");
    await send();
    await expect(first).resolves.toBe(true);
    await expect(second).resolves.toBe(true);
    expect(stepUp.state.open).toBe(false);
  });

  it("answers false when closed, when unmounted and when there is nothing to prove with", async () => {
    const stepUp = createStepUp(() => Promise.resolve(["password"]));
    const w = mountAttached(UiStepUpHost, { props: { stepUp, prove: { password: () => Promise.resolve() }, errorText }, global: global() });
    const closed = stepUp.request();
    await flushPromises();
    dialog()?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await flushPromises();
    await expect(closed).resolves.toBe(false);
    const gone = stepUp.request();
    await flushPromises();
    w.unmount();
    await expect(gone).resolves.toBe(false);
    await expect(createStepUp(() => Promise.resolve([])).request()).resolves.toBe(false);
  });
});
