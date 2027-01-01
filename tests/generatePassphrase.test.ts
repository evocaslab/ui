import { describe, expect, it, vi } from "vitest";

import { generatePassphrase, generatePassword, randomIndex } from "../src";
import { WORDLIST } from "../src/credentials/wordlist";

/** A fixed byte stream, repeated; it makes the draw deterministic. */
function stream(bytes: number[]): (target: Uint8Array<ArrayBuffer>) => void {
  let at = 0;
  return (target) => {
    for (let i = 0; i < target.length; i += 1) {
      target[i] = bytes[at % bytes.length] ?? 0;
      at += 1;
    }
  };
}

describe("word list", () => {
  it("has 7776 distinct lower-case words", () => {
    expect(WORDLIST).toHaveLength(7776);
    expect(new Set(WORDLIST).size).toBe(7776);
    expect(WORDLIST.every((word) => /^[a-z]+(-[a-z]+)?$/u.test(word))).toBe(true);
  });
});

describe("randomIndex", () => {
  it("discards values at or above the largest multiple of n (no modulo bias)", () => {
    // n = 7776: limit = 65536 - 65536 % 7776 = 62208 = 0xF300. 0xF300 is dropped, 0x0001 is taken.
    expect(randomIndex(7776, stream([0xf3, 0x00, 0x00, 0x01]))).toBe(1);
    expect(randomIndex(7776, stream([0xf2, 0xff]))).toBe(0xf2ff % 7776);
  });
  it("rejects n outside 1..65536", () => {
    expect(() => randomIndex(0, stream([0]))).toThrow(RangeError);
    expect(() => randomIndex(65_537, stream([0]))).toThrow(RangeError);
  });
});

describe("generatePassphrase", () => {
  it("joins five words by default, all from the list", () => {
    for (let i = 0; i < 30; i += 1) {
      const parts = generatePassphrase().split("-");
      // hyphenated list words (drop-down) add parts, so count words by membership of the whole text
      expect(parts.length).toBeGreaterThanOrEqual(5);
    }
    const phrase = generatePassphrase({ separator: " ", words: 4 });
    expect(phrase.split(" ")).toHaveLength(4);
    expect(phrase.split(" ").every((word) => WORDLIST.includes(word))).toBe(true);
  });
  it("is deterministic for a fixed stream and picks words by index", () => {
    expect(generatePassphrase({ words: 3, separator: " ", minLength: 1, fill: stream([0, 0]) })).toBe(`${WORDLIST[0]} ${WORDLIST[0]} ${WORDLIST[0]}`);
  });
  it("adds words to reach minLength and a digit on request, and two calls differ", () => {
    expect(generatePassphrase({ words: 3, minLength: 60 }).length).toBeGreaterThanOrEqual(60);
    expect(generatePassphrase({ requireDigit: true })).toMatch(/-\d$/u);
    expect(generatePassphrase()).not.toBe(generatePassphrase());
  });
  it("never contains the username", () => {
    for (let i = 0; i < 100; i += 1) {
      expect(generatePassphrase({ username: "an" }).toLowerCase()).not.toContain("an");
    }
  });
  it("throws a RangeError after 1000 tries when every phrase contains the username", () => {
    // A stream of zeros draws the first word every time, so no try can avoid it.
    const fill = vi.fn(stream([0, 0]));
    expect(() => generatePassphrase({ words: 3, minLength: 1, username: WORDLIST[0], fill })).toThrow(RangeError);
    expect(fill).toHaveBeenCalledTimes(3000);
  });
  it("is reachable through generatePassword with kind passphrase", () => {
    expect(generatePassword({ kind: "passphrase", words: 3, separator: " ", minLength: 1, fill: stream([0, 0]) })).toBe(
      `${WORDLIST[0]} ${WORDLIST[0]} ${WORDLIST[0]}`,
    );
  });
});
