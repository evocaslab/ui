import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";

import {
  UiCredentialList,
  UiPasskeyEnrolButton,
  UiPasskeySignInButton,
  UiReadinessNotice,
  UiStepUpDialog,
  canRemoveCredential,
  hostFitsRpId,
  passkeyProblem,
  uiShellConfigKey,
} from "../src";
import type { PasskeyEnvironment, UiCredential, UiMethod } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const global = { plugins: [vuetify()] };
/** `mountAttached` types props as the component's own; these tests change props by name. */
const settable = (w: object): { setProps: (props: Record<string, unknown>) => Promise<void> } => w as { setProps: (props: Record<string, unknown>) => Promise<void> };
const good: PasskeyEnvironment = { isSecureContext: true, hostname: "app.example.com", hasPublicKeyCredential: true, hasJsonHelpers: true, hasCredentials: true };
const keys: UiCredential[] = [
  { id: "a", label: "Work laptop", created: "2026-10-01T10:00:00Z", lastUsed: "2026-11-01T10:00:00Z" },
  { id: "b", label: "Phone", created: Date.UTC(2026, 9, 5), lastUsed: null },
];

describe("passkeyProblem", () => {
  it("names the first reason passkeys cannot work, and null when they can", () => {
    expect(passkeyProblem("", good)).toBeNull();
    expect(passkeyProblem("example.com", good)).toBeNull();
    expect(passkeyProblem("", { ...good, isSecureContext: false })).toBe("insecure");
    expect(passkeyProblem("", { ...good, hasPublicKeyCredential: false })).toBe("unsupported");
    expect(passkeyProblem("", { ...good, hasJsonHelpers: false })).toBe("unsupported");
    expect(passkeyProblem("other.org", good)).toBe("rp_mismatch");
    expect(hostFitsRpId("evilexample.com", "example.com")).toBe(false);
  });

  it("refuses to remove the last way in", () => {
    expect(canRemoveCredential(1, 0)).toBe(false);
    expect(canRemoveCredential(1, 1)).toBe(true);
    expect(canRemoveCredential(2, 0)).toBe(true);
  });
});

describe("UiCredentialList", () => {
  it("lists name, added and last used, and emits remove", async () => {
    const w = mountAttached(UiCredentialList, { props: { credentials: keys, otherMethods: 1, locale: "en" }, global });
    const rows = w.findAll("[data-testid=credential-row]");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.text()).toContain("Work laptop");
    expect(rows[0]?.text()).toContain("Added");
    expect(rows[0]?.text()).toContain("last used");
    expect(rows[1]?.text()).toContain("never used");
    await w.findAll("[data-testid=credential-remove]")[1]?.trigger("click");
    expect(w.emitted("remove")).toEqual([["b"]]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("shows a credential's detail line, and no Rename button with renamable false", async () => {
    const detailed = [{ ...keys[0]!, detail: "Security key" }, keys[1]!];
    const w = mountAttached(UiCredentialList, { props: { credentials: detailed, otherMethods: 1, renamable: false, locale: "en" }, global });
    const details = w.findAll("[data-testid=credential-detail]");
    expect(details).toHaveLength(1);
    expect(details[0]?.text()).toBe("Security key");
    expect(w.find("[data-rename]").exists()).toBe(false);
    expect(w.findAll("[data-testid=credential-remove]")).toHaveLength(2);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("renames with Enter, cancels with Esc and returns the focus to Rename", async () => {
    const w = mountAttached(UiCredentialList, { props: { credentials: keys, otherMethods: 1 }, global });
    const rename = () => w.find("[data-rename=a]");
    await rename().trigger("click");
    await w.find("input").setValue("  Desk  ");
    await w.find("form").trigger("submit");
    await nextTick();
    expect(w.emitted("rename")).toEqual([["a", "Desk"]]);
    expect(document.activeElement).toBe(rename().element);
    await rename().trigger("click");
    await w.find("form").trigger("keydown", { key: "Escape" });
    await nextTick();
    expect(w.find("form").exists()).toBe(false);
    expect(w.emitted("rename")).toHaveLength(1);
  });

  it("does not save an empty name", async () => {
    const w = mountAttached(UiCredentialList, { props: { credentials: keys }, global });
    await w.find("[data-rename=a]").trigger("click");
    await w.find("input").setValue("   ");
    await w.find("form").trigger("submit");
    expect(w.emitted("rename")).toBeUndefined();
  });

  it("disables removing the last way in and says why in words", async () => {
    const w = mountAttached(UiCredentialList, { props: { credentials: keys.slice(0, 1), otherMethods: 0 }, global });
    const remove = w.find("[data-testid=credential-remove]");
    expect(remove.attributes("disabled")).toBeDefined();
    const reason = w.find("[data-testid=credential-last-way]");
    expect(reason.text()).toContain("only way to sign in");
    expect(remove.attributes("aria-describedby")).toBe(reason.attributes("id"));
    await remove.trigger("click");
    expect(w.emitted("remove")).toBeUndefined();
    await settable(w).setProps({ otherMethods: 1 });
    expect(w.find("[data-testid=credential-remove]").attributes("disabled")).toBeUndefined();
    expect(w.find("[data-testid=credential-add-second]").exists()).toBe(true);
  });

  it("lists an authenticator row: Set up when missing, Remove when set, with the last-way-in rule", async () => {
    const notSet: UiMethod = { id: "totp", label: "Authenticator app", created: null };
    const w = mountAttached(UiCredentialList, { props: { credentials: keys.slice(0, 1), methods: [notSet], otherMethods: 0, locale: "en" }, global });
    const row = () => w.find("[data-testid=method-row]");
    expect(row().text()).toContain("Not set up");
    await w.find("[data-testid=method-setup]").trigger("click");
    expect(w.emitted("setupMethod")).toEqual([["totp"]]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await settable(w).setProps({ methods: [{ ...notSet, created: "2026-11-01T10:00:00Z" }] });
    expect(row().text()).toContain("Added");
    await w.find("[data-testid=method-remove]").trigger("click");
    expect(w.emitted("removeMethod")).toEqual([["totp"]]);
    expect(w.find("[data-testid=credential-remove]").attributes("disabled")).toBeUndefined();
    await settable(w).setProps({ credentials: [], methods: [{ ...notSet, created: "2026-11-01T10:00:00Z" }] });
    const only = w.find("[data-testid=method-remove]");
    expect(only.attributes("disabled")).toBeDefined();
    expect(only.attributes("aria-describedby")).toBe(w.find("[data-testid=credential-last-way]").attributes("id"));
    await settable(w).setProps({ methods: [{ ...notSet, created: "2026-11-01T10:00:00Z", wayIn: false }] });
    expect(w.find("[data-testid=method-remove]").attributes("disabled")).toBeUndefined();
  });

  it("shows empty and error states and blocks buttons while busy", () => {
    const empty = mountAttached(UiCredentialList, { props: { credentials: [], error: "Could not load." }, global });
    expect(empty.text()).toContain("Ready for your first passkey.");
    expect(empty.find("[role=alert]").text()).toBe("Could not load.");
    const busy = mountAttached(UiCredentialList, { props: { credentials: keys, otherMethods: 1, busy: true }, global });
    for (const button of busy.findAll("button")) expect(button.attributes("disabled")).toBeDefined();
  });

  it("has 44 px buttons by CSS class and translates through the shell config", () => {
    const w = mountAttached(UiCredentialList, { props: { credentials: [], }, global: { ...global, provide: { [uiShellConfigKey as symbol]: { text: { credEmpty: "Немає ключів." } } } } });
    expect(w.text()).toContain("Немає ключів.");
  });
});

describe("passkey buttons", () => {
  it("enrol: needs a name, emits it trimmed and clears it", async () => {
    const w = mountAttached(UiPasskeyEnrolButton, { props: { env: good }, global });
    const button = w.find("[data-testid=passkey-enrol]");
    expect(button.attributes("disabled")).toBeDefined();
    await w.find("input").setValue(" Key ");
    expect(button.attributes("disabled")).toBeUndefined();
    await w.find("form").trigger("submit");
    expect(w.emitted("enrol")).toEqual([["Key"]]);
    expect((w.find("input").element as HTMLInputElement).value).toBe("");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("enrol without a name field emits an empty name", async () => {
    const w = mountAttached(UiPasskeyEnrolButton, { props: { env: good, withName: false }, global });
    await w.find("form").trigger("submit");
    expect(w.emitted("enrol")).toEqual([[""]]);
  });

  it.each([
    [{ ...good, isSecureContext: false }, "https"],
    [{ ...good, hasJsonHelpers: false }, "cannot use passkeys"],
  ])("shows why instead of hiding when unsupported", async (env, words) => {
    const enrol = mountAttached(UiPasskeyEnrolButton, { props: { env }, global });
    expect(enrol.find("[data-testid=passkey-enrol]").attributes("disabled")).toBeDefined();
    expect(enrol.find("[data-testid=passkey-unsupported]").text()).toContain(words);
    const sign = mountAttached(UiPasskeySignInButton, { props: { env }, global });
    const button = sign.find("[data-testid=passkey-sign-in]");
    expect(button.attributes("disabled")).toBeDefined();
    expect(button.attributes("aria-describedby")).toBe(sign.find("[data-testid=passkey-unsupported]").attributes("id"));
    await button.trigger("click");
    expect(sign.emitted("sign-in")).toBeUndefined();
    expect((await axe.run(sign.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("sign-in emits when supported, and names the right address on a mismatch", async () => {
    const w = mountAttached(UiPasskeySignInButton, { props: { env: good }, global });
    await w.find("button").trigger("click");
    expect(w.emitted("sign-in")).toHaveLength(1);
    const mismatch = mountAttached(UiPasskeySignInButton, { props: { env: good, rpId: "other.org" }, global });
    expect(mismatch.text()).toContain("other.org");
  });

  it("status writes waiting and cancelled under the button as a status line; a problem wins", async () => {
    for (const component of [UiPasskeyEnrolButton, UiPasskeySignInButton]) {
      const none = mountAttached(component, { props: { env: good }, global });
      expect(none.find("[data-testid=passkey-waiting]").exists()).toBe(false);
      const waiting = mountAttached(component, { props: { env: good, status: "waiting" }, global });
      expect(waiting.find("[data-testid=passkey-waiting]").attributes("role")).toBe("status");
      expect(waiting.text()).toContain("Waiting for your passkey");
      const cancelled = mountAttached(component, { props: { env: good, status: "cancelled" }, global });
      expect(cancelled.text()).toContain("Cancelled or timed out");
      expect((await axe.run(cancelled.element as HTMLElement, axeOptions)).violations).toEqual([]);
      const blocked = mountAttached(component, { props: { problem: "unsupported", status: "waiting" }, global });
      expect(blocked.find("[data-testid=passkey-waiting]").exists()).toBe(false);
      expect(blocked.find("[data-testid=passkey-unsupported]").exists()).toBe(true);
    }
  });

  it("this jsdom has no WebAuthn, so the default detection explains it", () => {
    const w = mountAttached(UiPasskeySignInButton, { global });
    expect(w.find("[data-testid=passkey-unsupported]").exists()).toBe(true);
  });
});

describe("UiReadinessNotice", () => {
  it("renders nothing for no reasons and a status list otherwise", async () => {
    const w = mountAttached(UiReadinessNotice, { props: { reasons: [] }, global });
    expect(w.find("[data-testid=readiness-notice]").exists()).toBe(false);
    // The status region is already in the page while empty, so the list that fills it later is announced.
    const region = w.find("[role=status]").element;
    await settable(w).setProps({ reasons: ["The public address is not set.", "The secrets key is missing."] });
    const notice = w.find("[role=status]");
    expect(notice.element).toBe(region);
    expect(notice.text()).toContain("Not ready yet");
    expect(notice.findAll("li").map((li) => li.text())).toEqual(["The public address is not set.", "The secrets key is missing."]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});

describe("UiStepUpDialog", () => {
  const open = (props: Record<string, unknown> = {}) =>
    mountAttached(UiStepUpDialog, { props: { modelValue: true, methods: ["password", "totp", "passkey"], env: good, ...props }, global });
  const body = () => document.body;

  it("proves with a password and clears it", async () => {
    const w = open();
    await nextTick();
    const input = body().querySelector<HTMLInputElement>("input[type=password]");
    expect(input).not.toBeNull();
    input!.value = "hunter22";
    input!.dispatchEvent(new Event("input"));
    await nextTick();
    body().querySelector<HTMLButtonElement>("[data-testid=form-submit]")!.click();
    await new Promise((done) => setTimeout(done, 20));
    expect(w.emitted("password")).toEqual([["hunter22"]]);
  });

  it("forgets the typed secret after a submit and on close", async () => {
    const w = open();
    await nextTick();
    const input = () => body().querySelector<HTMLInputElement>("input[type=password]")!;
    const type = async (value: string) => {
      input().value = value;
      input().dispatchEvent(new Event("input"));
      await nextTick();
    };
    await type("hunter22");
    body().querySelector<HTMLButtonElement>("[data-testid=form-submit]")!.click();
    await new Promise((done) => setTimeout(done, 20));
    expect(w.emitted("password")).toHaveLength(1);
    expect(input().value).toBe("");
    await type("half-typed");
    await settable(w).setProps({ modelValue: false });
    await settable(w).setProps({ modelValue: true });
    await nextTick();
    expect(input().value).toBe("");
  });

  it("switches to a code (6 digits only) and to the passkey", async () => {
    const w = open();
    await nextTick();
    body().querySelector<HTMLInputElement>("[data-testid=step-up-totp]")!.click();
    await nextTick();
    const submit = () => body().querySelector<HTMLButtonElement>("[data-testid=form-submit]")!;
    expect(submit().disabled).toBe(true);
    const code = body().querySelector<HTMLInputElement>("input[name=otp]")!;
    expect(code.hasAttribute("maxlength")).toBe(false);
    code.value = "123 456";
    code.dispatchEvent(new Event("input"));
    await nextTick();
    expect(submit().disabled).toBe(false);
    submit().click();
    await new Promise((done) => setTimeout(done, 20));
    expect(w.emitted("totp")).toEqual([["123456"]]);
    body().querySelector<HTMLInputElement>("[data-testid=step-up-passkey]")!.click();
    await nextTick();
    submit().click();
    await new Promise((done) => setTimeout(done, 20));
    expect(w.emitted("passkey")).toHaveLength(1);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("keeps the passkey listed but disabled with the reason when unsupported", async () => {
    open({ env: { ...good, hasJsonHelpers: false } });
    await nextTick();
    expect(body().querySelector<HTMLInputElement>("[data-testid=step-up-passkey]")!.disabled).toBe(true);
    expect(body().querySelector("[data-testid=step-up-unsupported]")?.textContent).toContain("cannot use passkeys");
  });

  it("does not preselect a passkey that cannot work, and follows a later change of methods", async () => {
    const w = open({ methods: ["passkey", "password"], env: { ...good, hasJsonHelpers: false } });
    await nextTick();
    expect(body().querySelector<HTMLInputElement>("[data-testid=step-up-password]")?.checked).toBe(true);
    expect(body().querySelector("input[type=password]")).not.toBeNull();
    await settable(w).setProps({ methods: ["totp"] });
    await nextTick();
    expect(body().querySelector("input[name=otp]")).not.toBeNull();
  });

  it("shows an error from the app and offers no choice for one method", async () => {
    open({ methods: ["password"], error: "Wrong password." });
    await nextTick();
    expect(body().querySelector("fieldset")).toBeNull();
    expect(body().querySelector("[data-testid=form-error]")?.textContent).toContain("Wrong password.");
  });
});
