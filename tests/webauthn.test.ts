import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { conditionalPasskeyAvailable, createPasskey, getPasskey, passkeyPromptCancelled } from "../src/credentials/webauthn";

/** jsdom has no WebAuthn: a stand-in for the parts the helpers use. */
class FakePublicKeyCredential {
  static parseCreationOptionsFromJSON = vi.fn((options: unknown) => ({ parsed: "create", options }));
  static parseRequestOptionsFromJSON = vi.fn((options: unknown) => ({ parsed: "get", options }));
  toJSON(): unknown {
    return { id: "cred-1", type: "public-key" };
  }
}

const create = vi.fn<(options: unknown) => Promise<unknown>>();
const get = vi.fn<(options: unknown) => Promise<unknown>>();

beforeEach(() => {
  vi.stubGlobal("PublicKeyCredential", FakePublicKeyCredential);
  Object.defineProperty(navigator, "credentials", { configurable: true, value: { create, get } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "credentials");
  create.mockReset();
  get.mockReset();
});

const creationOptions = { challenge: "abc", rp: { name: "App" }, user: { id: "dQ", name: "a", displayName: "A" }, pubKeyCredParams: [] };
const requestOptions = { challenge: "abc" };

describe("passkey ceremony helpers", () => {
  it("createPasskey parses the server's JSON options, calls credentials.create and returns the credential's JSON", async () => {
    create.mockResolvedValue(new FakePublicKeyCredential());
    await expect(createPasskey(creationOptions)).resolves.toEqual({ id: "cred-1", type: "public-key" });
    expect(FakePublicKeyCredential.parseCreationOptionsFromJSON).toHaveBeenCalledWith(creationOptions);
    expect(create).toHaveBeenCalledWith({ publicKey: { parsed: "create", options: creationOptions } });
  });

  it("getPasskey parses the request options, calls credentials.get and passes an abort signal through", async () => {
    get.mockResolvedValue(new FakePublicKeyCredential());
    const signal = new AbortController().signal;
    await expect(getPasskey(requestOptions, signal)).resolves.toEqual({ id: "cred-1", type: "public-key" });
    expect(get).toHaveBeenCalledWith({ publicKey: { parsed: "get", options: requestOptions }, signal });
  });

  it("getPasskey forwards the mediation mode when given", async () => {
    get.mockResolvedValue(new FakePublicKeyCredential());
    const signal = new AbortController().signal;
    await expect(getPasskey(requestOptions, signal, "conditional")).resolves.toEqual({ id: "cred-1", type: "public-key" });
    expect(get).toHaveBeenCalledWith({ publicKey: { parsed: "get", options: requestOptions }, signal, mediation: "conditional" });
  });

  it("conditionalPasskeyAvailable reflects isConditionalMediationAvailable and handles absence or rejection", async () => {
    await expect(conditionalPasskeyAvailable()).resolves.toBe(false);
    Object.assign(FakePublicKeyCredential, { isConditionalMediationAvailable: vi.fn(() => Promise.resolve(true)) });
    await expect(conditionalPasskeyAvailable()).resolves.toBe(true);
    Object.assign(FakePublicKeyCredential, { isConditionalMediationAvailable: vi.fn(() => Promise.resolve(false)) });
    await expect(conditionalPasskeyAvailable()).resolves.toBe(false);
    Object.assign(FakePublicKeyCredential, { isConditionalMediationAvailable: vi.fn(() => Promise.reject(new Error("boom"))) });
    await expect(conditionalPasskeyAvailable()).resolves.toBe(false);
    Reflect.deleteProperty(FakePublicKeyCredential, "isConditionalMediationAvailable");
  });

  it("treats a null credential as a cancelled prompt", async () => {
    get.mockResolvedValue(null);
    const error: unknown = await getPasskey(requestOptions).catch((caught: unknown) => caught);
    expect(passkeyPromptCancelled(error)).toBe(true);
  });

  it.each([
    ["null", null],
    ["an array", ["cred-1"]],
  ])("rejects with a TypeError when toJSON() returns %s", async (_name, json) => {
    const credential = new FakePublicKeyCredential();
    vi.spyOn(credential, "toJSON").mockReturnValue(json);
    create.mockResolvedValue(credential);
    await expect(createPasskey(creationOptions)).rejects.toThrow(TypeError);
  });

  it("passkeyPromptCancelled is true for NotAllowedError and AbortError, false for other failures", () => {
    expect(passkeyPromptCancelled(new DOMException("closed", "NotAllowedError"))).toBe(true);
    expect(passkeyPromptCancelled(new DOMException("aborted", "AbortError"))).toBe(true);
    expect(passkeyPromptCancelled(new DOMException("bad", "SecurityError"))).toBe(false);
    expect(passkeyPromptCancelled(new Error("NotAllowedError"))).toBe(false);
    expect(passkeyPromptCancelled(undefined)).toBe(false);
  });
});
