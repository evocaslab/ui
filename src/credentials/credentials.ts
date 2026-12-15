import { fmt } from "../lists/listText";
import type { ShellText } from "../shell/shellText";

/** One passkey or security key as the list shows it. Times are epoch milliseconds, a `Date` or an ISO string. */
export interface UiCredential {
  id: string;
  label: string;
  created: Date | string | number;
  /** `null` or missing: never used. */
  lastUsed?: Date | string | number | null;
  /** An extra line under the name, such as the kind of key ("Security key") or the device it lives on. */
  detail?: string | undefined;
}

/**
 * Another sign-in method listed next to the passkeys, such as an authenticator app (TOTP). `created` missing or `null`
 * means it is not set up yet (the row offers Set up); a date means it is set up (the row offers Remove and prints "added <date>"); `true` means set up with the date unknown (the row prints "Set up"). `wayIn: false`
 * marks a second factor that cannot sign anyone in alone: it is always removable and does not count as a way in.
 */
export interface UiMethod {
  id: string;
  label: string;
  created?: Date | string | number | true | null;
  /** Default `true`: a set-up method counts as a way in for the last-way-in rule. */
  wayIn?: boolean;
}

/** One signed-in device as `UiSecurityPanel`'s sessions list shows it. `current` marks this device (it has no Sign out button). */
export interface UiSession {
  id: string;
  label: string;
  detail?: string | undefined;
  lastActive?: Date | string | number | null;
  current?: boolean;
}

/** Why passkeys cannot be used on this page: the address is not secure, the browser lacks WebAuthn, or the site address does not fit the account's relying-party id. */
export type PasskeyProblem = "insecure" | "unsupported" | "rp_mismatch";
/** Where the browser ceremony stands, set by the app: the prompt is open, or the person cancelled or it timed out. */
export type PasskeyStatus = "waiting" | "cancelled";

/** What the page needs to know about the browser; a parameter so tests (and SSR) need no globals. */
export interface PasskeyEnvironment {
  isSecureContext: boolean;
  hostname: string;
  hasPublicKeyCredential: boolean;
  hasJsonHelpers: boolean;
  hasCredentials: boolean;
}

export function browserPasskeyEnvironment(): PasskeyEnvironment {
  const hasKey = typeof PublicKeyCredential !== "undefined";
  return {
    isSecureContext: typeof window !== "undefined" && window.isSecureContext,
    hostname: typeof window === "undefined" ? "" : window.location.hostname,
    hasPublicKeyCredential: hasKey,
    hasJsonHelpers: hasKey && "parseCreationOptionsFromJSON" in PublicKeyCredential && "parseRequestOptionsFromJSON" in PublicKeyCredential,
    hasCredentials: typeof navigator !== "undefined" && typeof navigator.credentials !== "undefined",
  };
}

/** Whether a page on `host` may use credentials scoped to `rpId`: the same host or a subdomain of it. */
export function hostFitsRpId(host: string, rpId: string): boolean {
  return host === rpId || host.endsWith(`.${rpId}`);
}

/** The reason passkeys cannot be used here, or `null` when they can. `rpId` is the app's own relying-party id (empty: not checked). */
export function passkeyProblem(rpId = "", env: PasskeyEnvironment = browserPasskeyEnvironment()): PasskeyProblem | null {
  if (!env.isSecureContext) return "insecure";
  if (!env.hasPublicKeyCredential || !env.hasJsonHelpers || !env.hasCredentials) return "unsupported";
  if (rpId !== "" && !hostFitsRpId(env.hostname, rpId)) return "rp_mismatch";
  return null;
}

/** The sentence that explains a problem, in the configured language. */
export function passkeyProblemText(problem: PasskeyProblem, text: ShellText, rpId = ""): string {
  if (problem === "insecure") return text.credInsecure;
  if (problem === "unsupported") return text.credUnsupported;
  return fmt(text.credRpMismatch, { n: rpId });
}

/**
 * Whether removing `credentialCount` passkeys leaves a way in: another passkey, or `otherMethods` (a password, an SSO
 * link, anything else the app counts). The server must enforce this too; this only explains it.
 */
export function canRemoveCredential(credentialCount: number, otherMethods: number): boolean {
  return credentialCount > 1 || otherMethods > 0;
}

export type StepUpMethod = "password" | "totp" | "passkey";

/** A second factor the person can use at sign-in (`UiSignInMethodSwitch`). */
export type SignInFactor = "passkey" | "totp" | "recovery";

/** The date as the page language shows it; an unreadable value gives an empty string. */
export function formatCredentialDate(value: Date | string | number, locale?: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}
