import { WORDLIST } from "./wordlist";

/**
 * A passphrase of random words from the EFF long list (7776 words, about 12.9 bits each; five words is about 64 bits),
 * picked with the platform's CSPRNG and rejection sampling. Pure, no Vue. Words are joined by `separator`; the result
 * is at least `minLength` characters (more words are added until it is), never contains `username`, and with
 * `requireDigit` ends with one random digit.
 */
export interface PassphraseOptions {
  /** How many words; default 5, from 3 to 12. */
  words?: number;
  /** Between words; default "-". */
  separator?: string;
  /** The shortest the caller's policy allows in characters; more words are added to reach it. Default 12. */
  minLength?: number;
  /** Append one random digit (for a policy that asks for one). Default false. */
  requireDigit?: boolean;
  /** The account name or e-mail: the result never contains it. */
  username?: string | undefined;
  /** Random bytes; only tests pass one (a fixed stream). */
  fill?: (bytes: Uint8Array<ArrayBuffer>) => void;
}

const cryptoFill = (bytes: Uint8Array<ArrayBuffer>): void => {
  globalThis.crypto.getRandomValues(bytes);
};

/** A uniform integer in `[0, n)` for n up to 65536 from two bytes; values at or above the largest multiple are discarded. */
export function randomIndex(n: number, fill: (bytes: Uint8Array<ArrayBuffer>) => void): number {
  if (!Number.isInteger(n) || n < 1 || n > 65_536) throw new RangeError("n must be an integer from 1 to 65536");
  const limit = 65_536 - (65_536 % n);
  const pair = new Uint8Array(2);
  for (;;) {
    fill(pair);
    const value = (pair[0] ?? 0) * 256 + (pair[1] ?? 0);
    if (value < limit) return value % n;
  }
}

export function generatePassphrase(options: PassphraseOptions = {}): string {
  const fill = options.fill ?? cryptoFill;
  const separator = options.separator ?? "-";
  const minLength = options.minLength ?? 12;
  const user = (options.username ?? "").trim().toLowerCase();
  let count = Math.min(Math.max(options.words ?? 5, 3), 12);
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const parts = Array.from({ length: count }, () => WORDLIST[randomIndex(WORDLIST.length, fill)] ?? "");
    if (options.requireDigit === true) parts.push(String(randomIndex(10, fill)));
    const phrase = parts.join(separator);
    if (phrase.length < minLength && count < 12) {
      count += 1;
      continue;
    }
    if (user === "" || !phrase.toLowerCase().includes(user)) return phrase;
  }
  throw new RangeError("no passphrase without the username in 1000 tries: the username is too short to avoid");
}
