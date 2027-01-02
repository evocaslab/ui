/**
 * The passkey ceremony in the browser. The server sends its WebAuthn options as JSON; the browser parses them
 * (`PublicKeyCredential.parse…OptionsFromJSON`), asks the person, and the credential's `toJSON()` goes back to the server
 * untouched. A closed or timed-out prompt is a `NotAllowedError` (an `AbortError` when the app aborts it):
 * `passkeyPromptCancelled` tells that from a real failure, so the app shows "cancelled", not an error.
 */

/** A created or fetched credential as the browser's `toJSON()`; the app posts it to the server as it is. */
export type PasskeyCredentialJSON = Record<string, unknown>;

function isJsonObject(value: unknown): value is PasskeyCredentialJSON {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function credentialJson(credential: Credential | null): PasskeyCredentialJSON {
  if (!(credential instanceof PublicKeyCredential)) throw new DOMException("No credential was returned.", "NotAllowedError");
  const json: unknown = credential.toJSON();
  if (!isJsonObject(json)) throw new TypeError("The credential's toJSON() did not return an object.");
  return json;
}

/** Register a passkey from the server's creation options (`navigator.credentials.create`); resolves to its JSON. */
export async function createPasskey(options: PublicKeyCredentialCreationOptionsJSON, signal?: AbortSignal): Promise<PasskeyCredentialJSON> {
  const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(options);
  return credentialJson(await navigator.credentials.create(signal === undefined ? { publicKey } : { publicKey, signal }));
}

/** True when the browser supports passkey autofill (WebAuthn conditional mediation). */
export async function conditionalPasskeyAvailable(): Promise<boolean> {
  if (typeof PublicKeyCredential === "undefined" || typeof PublicKeyCredential.isConditionalMediationAvailable !== "function") return false;
  try {
    return await PublicKeyCredential.isConditionalMediationAvailable();
  } catch {
    return false;
  }
}

/** Sign in with a passkey from the server's request options (`navigator.credentials.get`); resolves to the assertion's JSON. */
export async function getPasskey(
  options: PublicKeyCredentialRequestOptionsJSON,
  signal?: AbortSignal,
  mediation?: CredentialMediationRequirement,
): Promise<PasskeyCredentialJSON> {
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(options);
  const request: CredentialRequestOptions = { publicKey };
  if (signal !== undefined) request.signal = signal;
  if (mediation !== undefined) request.mediation = mediation;
  return credentialJson(await navigator.credentials.get(request));
}

/** True when the person closed the browser's prompt, it timed out, or the app aborted it; false for a real failure. */
export function passkeyPromptCancelled(error: unknown): boolean {
  return error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "AbortError");
}
