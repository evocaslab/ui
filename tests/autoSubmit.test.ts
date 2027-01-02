import { flushPromises } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UiSignInFlow, UiTotpSetup } from "../src";
import type { SignInApi } from "../src";
import { cleanup, mountAttached, vuetify } from "./helpers";

// A password manager's fill and submit: values set with no `input` event, a submit in the same tick, and a native
// `form.submit()`. The real browser cases are in e2e/sign-in-auto-submit.spec.ts. Invented data only.
const global = (): { plugins: unknown[] } => ({ plugins: [vuetify()] });
const done = () => Promise.resolve({ session: "ada" });
const errorText = (): string => "failed";

function api() {
  return {
    password: vi.fn(() => Promise.resolve({ next: "second" as const, pending: "p1", factors: ["totp"] as const })),
    passkey: { options: vi.fn(), signIn: vi.fn(done) },
    second: { totp: vi.fn(done) },
  } satisfies SignInApi<string>;
}

const field = (w: VueWrapper, name: string): HTMLInputElement => w.get<HTMLInputElement>(`input[name="${name}"]`).element;
const button = (w: VueWrapper): HTMLButtonElement => w.get<HTMLButtonElement>('[data-testid="auth-submit"]').element;
const formButtons = (w: VueWrapper): string[] => w.findAll("form button").map((b) => b.attributes("data-testid") ?? b.classes()[0] ?? "");
function silently(w: VueWrapper): void {
  field(w, "username").value = "ada@example.test";
  field(w, "password").value = "made up words";
}

/** A stand-in for `window.navigation`, which jsdom lacks. */
function stubNavigation(): EventTarget {
  const navigation = new EventTarget();
  vi.stubGlobal("navigation", navigation);
  return navigation;
}

/** What the browser tells about a native submission of `form`. */
function nativeSubmit(navigation: EventTarget, form: HTMLFormElement | null): Event {
  const event = Object.assign(new Event("navigate", { cancelable: true }), { formData: new FormData(form ?? undefined) });
  navigation.dispatchEvent(event);
  return event;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("a password manager's fill and submit on UiAuthCard", () => {
  it("signs in on both steps when filled with no input event and clicked at once", async () => {
    const calls = api();
    const w = mountAttached(UiSignInFlow, { props: { api: calls, errorText }, global: global() }) as VueWrapper;
    await flushPromises();
    silently(w);
    button(w).click();
    await flushPromises();
    expect(calls.password).toHaveBeenCalledWith({ identifier: "ada@example.test", password: "made up words", fields: {} });
    field(w, "otp").value = "123456";
    button(w).click();
    await flushPromises();
    expect(calls.second.totp).toHaveBeenCalledWith("p1", "123456");
  });

  it("sends one password call for two submits close together", async () => {
    const calls = api();
    const w = mountAttached(UiSignInFlow, { props: { api: calls, errorText }, global: global() }) as VueWrapper;
    await flushPromises();
    silently(w);
    button(w).click();
    button(w).click();
    await flushPromises();
    expect(calls.password).toHaveBeenCalledTimes(1);
  });

  it("leaves only the submit and reveal buttons in the form", async () => {
    const calls = api();
    const w = mountAttached(UiSignInFlow, { props: { api: calls, errorText }, global: global() }) as VueWrapper;
    await flushPromises();
    expect(formButtons(w)).toEqual(["ui-field__toggle", "auth-submit"]);
    expect(w.find('form [data-testid="passkey-sign-in"]').exists()).toBe(false);
    silently(w);
    button(w).click();
    await flushPromises();
    expect(formButtons(w)).toEqual(["auth-submit"]);
    expect(w.find('[data-testid="sign-in-restart"]').exists()).toBe(true);
  });

  it("cancels a native submission and signs in, where the browser tells of one", async () => {
    const navigation = stubNavigation();
    const calls = api();
    const w = mountAttached(UiSignInFlow, { props: { api: calls, errorText }, global: global() }) as VueWrapper;
    await flushPromises();
    const form = field(w, "password").form;
    expect(form?.getAttribute("method")).toBe("post");
    silently(w);
    expect(nativeSubmit(navigation, form).defaultPrevented).toBe(true);
    await flushPromises();
    expect(calls.password).toHaveBeenCalledTimes(1);
    // Another form's submission is not this card's.
    expect(nativeSubmit(navigation, document.createElement("form")).defaultPrevented).toBe(false);
  });

  it("has the browser drop a native submission where it does not tell of one", async () => {
    const w = mountAttached(UiSignInFlow, { props: { api: api(), errorText }, global: global() }) as VueWrapper;
    await flushPromises();
    expect(field(w, "password").form?.getAttribute("method")).toBe("dialog");
  });

  it("does the same for the authenticator enrolment's own form", async () => {
    const navigation = stubNavigation();
    const w = mountAttached(UiTotpSetup, { props: { qrSvg: "<svg/>", secret: "ABC123" }, global: global() }) as VueWrapper;
    field(w, "otp").value = "123456";
    expect(nativeSubmit(navigation, field(w, "otp").form).defaultPrevented).toBe(true);
    await flushPromises();
    expect(w.emitted("submit")).toHaveLength(1);
  });
});
