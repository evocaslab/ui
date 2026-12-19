// The calls `UiSignInFlow` and the enrolment components make. The app implements them against its own server; the
// library never fetches. `S` is whatever the app means by "signed in".
import type { SignInFactor } from "../credentials/credentials";
import type { PasskeyCredentialJSON } from "../credentials/webauthn";

/** A finished sign-in. `recoveryCodes` (non-empty) are shown once before the flow reports `done`. */
export interface SignInDone<S> {
  session: S;
  recoveryCodes?: readonly string[] | undefined;
}

/** What follows the password: signed in, a second step, or the first enrolment of a second factor. */
export type SignInNext<S> =
  | ({ next: "done" } & SignInDone<S>)
  | { next: "second"; pending: string; factors: readonly SignInFactor[] }
  | { next: "enrol"; pending: string };

/** The values of the app's extra `fields`, by their `name`, trimmed. */
export type SignInValues = Readonly<Record<string, string>>;

/** An extra field above the account name (a workspace, a tenant). Every field is required. */
export interface SignInField {
  name: string;
  label: string;
  autocomplete?: string | undefined;
  /** What to type, shown under the field and read with it. */
  hint?: string | undefined;
  /** The passkey button needs it too: it asks for the field first when it is empty. */
  neededForPasskey?: boolean | undefined;
}

/** A new authenticator secret: the text to type by hand and the QR code as SVG text. */
export interface TotpStart {
  secret: string;
  qrSvg: string;
}

/** How a first second factor is enrolled; `passkey` and `securityKey` differ only in what the app asks its server for. */
export type EnrolKind = "totp" | "passkey" | "securityKey";

/**
 * The sign-in calls. A missing member hides that way: no `passkey` means no passkey button on the first step, and the
 * second step and the enrolment offer only what has a member here. `pending` is the app's token of the unfinished
 * sign-in; the flow keeps it in memory only.
 */
export interface SignInApi<S> {
  password: (credentials: { identifier: string; password: string; fields: SignInValues }) => Promise<SignInNext<S>>;
  passkey?:
    | {
        options: (fields: SignInValues) => Promise<PublicKeyCredentialRequestOptionsJSON>;
        signIn: (credential: PasskeyCredentialJSON, fields: SignInValues) => Promise<SignInDone<S>>;
      }
    | undefined;
  second?:
    | {
        totp?: ((pending: string, code: string) => Promise<SignInDone<S>>) | undefined;
        recovery?: ((pending: string, code: string) => Promise<SignInDone<S>>) | undefined;
        passkey?:
          | {
              options: (pending: string) => Promise<PublicKeyCredentialRequestOptionsJSON>;
              signIn: (pending: string, credential: PasskeyCredentialJSON) => Promise<SignInDone<S>>;
            }
          | undefined;
      }
    | undefined;
  enrol?:
    | {
        totp?:
          | {
              start: (pending: string) => Promise<TotpStart>;
              confirm: (pending: string, code: string) => Promise<SignInDone<S>>;
            }
          | undefined;
        passkey?:
          | {
              options: (pending: string, kind: Exclude<EnrolKind, "totp">) => Promise<PublicKeyCredentialCreationOptionsJSON>;
              register: (pending: string, kind: Exclude<EnrolKind, "totp">, made: { name: string; credential: PasskeyCredentialJSON }) => Promise<SignInDone<S>>;
            }
          | undefined;
      }
    | undefined;
}
