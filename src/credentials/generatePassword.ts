import { generatePassphrase } from "./generatePassphrase";

/**
 * A random password from the platform's CSPRNG (`crypto.getRandomValues`, never `Math.random`). Pure, no Vue.
 * Each character is picked by rejection sampling, so no character is more likely than another (no modulo bias).
 * The result has at least one lower-case letter, one upper-case letter and one digit, never contains `username`
 * (case-insensitive) and, with `avoidAmbiguous`, none of `0 O 1 l I`.
 */
export interface GenerateOptions {
  /** Characters; default 16, never below `minLength` (default 12) or 8, never above 128. */
  length?: number;
  /** The shortest the caller's policy allows; raises `length`. */
  minLength?: number;
  /** Add `-_.!?#$%&*+=` to the alphabet and require one. Default false (easy to type and to read out). */
  symbols?: boolean;
  /** Leave out `0 O 1 l I`. Default false. */
  avoidAmbiguous?: boolean;
  /** The account name or e-mail: the result never contains it. */
  username?: string | undefined;
  /** `random` (default) characters, or `passphrase`: words from the EFF long list (see `generatePassphrase`). */
  kind?: "random" | "passphrase";
  /** `passphrase` only: how many words (default 5). */
  words?: number;
  /** `passphrase` only: between words (default "-"). */
  separator?: string;
  /** `passphrase` only: end with one random digit. A random password always has a digit. */
  requireDigit?: boolean;
  /** Random bytes; only tests pass one (a fixed stream). */
  fill?: (bytes: Uint8Array<ArrayBuffer>) => void;
}

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const SYMBOLS = "-_.!?#$%&*+=";
const AMBIGUOUS = /[0O1lI]/gu;

const cryptoFill = (bytes: Uint8Array<ArrayBuffer>): void => {
  globalThis.crypto.getRandomValues(bytes);
};

/** A uniform integer in `[0, n)` from a byte source: bytes at or above the largest multiple of `n` are discarded. */
export function randomBelow(n: number, fill: (bytes: Uint8Array<ArrayBuffer>) => void): number {
  if (!Number.isInteger(n) || n < 1 || n > 256) throw new RangeError("n must be an integer from 1 to 256");
  const limit = 256 - (256 % n);
  const byte = new Uint8Array(1);
  for (;;) {
    fill(byte);
    const value = byte[0] ?? 0;
    if (value < limit) return value % n;
  }
}

const strip = (set: string, avoid: boolean): string => (avoid ? set.replace(AMBIGUOUS, "") : set);

export function generatePassword(options: GenerateOptions = {}): string {
  const fill = options.fill ?? cryptoFill;
  if (options.kind === "passphrase") {
    return generatePassphrase({
      ...(options.words === undefined ? {} : { words: options.words }),
      ...(options.separator === undefined ? {} : { separator: options.separator }),
      ...(options.minLength === undefined ? {} : { minLength: options.minLength }),
      ...(options.requireDigit === undefined ? {} : { requireDigit: options.requireDigit }),
      username: options.username,
      fill,
    });
  }
  const length = Math.min(Math.max(options.length ?? 16, options.minLength ?? 12, 8), 128);
  const avoid = options.avoidAmbiguous ?? false;
  const groups = [strip(LOWER, avoid), strip(UPPER, avoid), strip(DIGITS, avoid), ...(options.symbols === true ? [SYMBOLS] : [])];
  const alphabet = groups.join("");
  const user = (options.username ?? "").trim().toLowerCase();
  const pick = (set: string): string => set.charAt(randomBelow(set.length, fill));

  // A very short username (one letter) is in almost every password: give up instead of spinning.
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    // One from each group first (so every class is present), the rest from everything, then a Fisher-Yates shuffle.
    const chars = [...groups.map(pick), ...Array.from({ length: length - groups.length }, () => pick(alphabet))];
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = randomBelow(i + 1, fill);
      [chars[i], chars[j]] = [chars[j] ?? "", chars[i] ?? ""];
    }
    const password = chars.join("");
    if (user === "" || !password.toLowerCase().includes(user)) return password;
  }
  throw new RangeError("no password without the username in 1000 tries: the username is too short to avoid");
}
