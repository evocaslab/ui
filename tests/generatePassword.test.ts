import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { generatePassword, randomBelow, UiNewPasswordField } from "../src";
import { WORDLIST } from "../src/credentials/wordlist";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

const WORDS = new Set(WORDLIST);

/**
 * The EFF list holds a few hyphenated words (`felt-tip`, `t-shirt`, `yo-yo`) and the phrase is joined by "-", so a
 * plain split cuts them in two: about 1 run in 400 failed on "felt". Rejoin a pair that is a word of the list.
 */
function joinHyphenated(tokens: string[]): string[] {
  const words: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const pair = `${tokens[index] ?? ""}-${tokens[index + 1] ?? ""}`;
    if (index + 1 < tokens.length && WORDS.has(pair)) {
      words.push(pair);
      index += 1;
    } else words.push(tokens[index] ?? "");
  }
  return words;
}

afterEach(cleanup);

describe("generatePassword", () => {
  it("has the default length 16, never below minLength, and every class", () => {
    for (let i = 0; i < 50; i += 1) {
      const password = generatePassword();
      expect(password).toHaveLength(16);
      expect(password).toMatch(/[a-z]/u);
      expect(password).toMatch(/[A-Z]/u);
      expect(password).toMatch(/\d/u);
    }
    expect(generatePassword({ minLength: 24 })).toHaveLength(24);
    expect(generatePassword({ length: 3, minLength: 4 })).toHaveLength(8);
  });

  it("adds a symbol only on request and leaves out ambiguous characters when asked", () => {
    expect(generatePassword({ length: 64 })).not.toMatch(/[^\da-z]/iu);
    for (let i = 0; i < 30; i += 1) {
      expect(generatePassword({ symbols: true })).toMatch(/[^\da-z]/iu);
      expect(generatePassword({ length: 64, avoidAmbiguous: true })).not.toMatch(/[0O1lI]/u);
    }
  });

  it("never contains the username, whatever the case", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(generatePassword({ length: 8, username: "ab" }).toLowerCase()).not.toContain("ab");
    }
  });

  it("gives up on a username that cannot be avoided", () => {
    expect(() => generatePassword({ username: "a", fill: (bytes) => bytes.fill(0) })).toThrow(RangeError);
  });

  it("two calls differ", () => {
    expect(generatePassword()).not.toBe(generatePassword());
  });

  it("never uses Math.random", () => {
    const spy = vi.spyOn(Math, "random");
    generatePassword();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("randomBelow has no modulo bias: bytes at or above the largest multiple are discarded", () => {
    const stream = [250, 255, 7];
    let i = 0;
    const fill = (bytes: Uint8Array): void => {
      bytes[0] = stream[i] ?? 0;
      i += 1;
    };
    // n = 10: the limit is 250, so 250 and 255 are rejected and 7 is returned on the third byte.
    expect(randomBelow(10, fill)).toBe(7);
    expect(i).toBe(3);
    // Every value in 0..249 maps evenly: 25 bytes per result.
    const counts = new Array<number>(10).fill(0);
    for (let b = 0; b < 250; b += 1) {
      let used = false;
      const once = randomBelow(10, (bytes) => {
        bytes[0] = used ? 0 : b;
        used = true;
      });
      counts[once] = (counts[once] ?? 0) + 1;
    }
    expect(new Set(counts)).toEqual(new Set([25]));
    expect(() => randomBelow(0, fill)).toThrow(RangeError);
  });
});

describe("UiNewPasswordField generate", () => {
  const mountField = (props: Record<string, unknown> = {}) =>
    mountAttached(UiNewPasswordField, { props: { label: "New password", generate: true, ...props }, global: { plugins: [vuetify()] } });

  it("has no generate button unless `generate` is set", () => {
    const w = mountField({ generate: false });
    expect(w.text()).not.toContain("Generate a password");
  });

  it("fills both fields, validates, announces without the password and shows a copy button", async () => {
    const w = mountField({ username: "ann@example.org" });
    await w.findAll("button").find((b) => b.text() === "Generate a password")?.trigger("click");
    const [first, second] = w.findAll("input[autocomplete=new-password]");
    const value = (first?.element as HTMLInputElement).value;
    expect(value).toHaveLength(16);
    expect((second?.element as HTMLInputElement).value).toBe(value);
    expect(w.emitted("valid")).toContainEqual([true]);
    const status = w.find("[role=status]");
    expect(status.text()).toBe("A password was generated and filled into both fields.");
    expect(status.text()).not.toContain(value);
    expect(w.find("code").text()).toBe(value);
    expect(w.text()).toContain("Copy the password");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("fills a passphrase of EFF words with `generateKind=passphrase` and meets the digit rule", async () => {
    const w = mountField({ generateKind: "passphrase", requireDigit: true, username: "ann" });
    await w.findAll("button").find((b) => b.text() === "Generate a password")?.trigger("click");
    const [first, second] = w.findAll("input[autocomplete=new-password]");
    const value = (first?.element as HTMLInputElement).value;
    expect((second?.element as HTMLInputElement).value).toBe(value);
    const parts = value.split("-");
    expect(parts.at(-1)).toMatch(/^\d$/u);
    const words = joinHyphenated(parts.slice(0, -1));
    expect(words.length).toBeGreaterThanOrEqual(5);
    for (const word of words) expect(WORDLIST).toContain(word);
    expect(value.toLowerCase()).not.toContain("ann");
    expect(w.emitted("valid")).toContainEqual([true]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("copies to the clipboard and hides the box when the user edits the field", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const w = mountField();
    await w.findAll("button").find((b) => b.text() === "Generate a password")?.trigger("click");
    const value = w.find("code").text();
    await w.findAll("button").find((b) => b.text() === "Copy the password")?.trigger("click");
    expect(writeText).toHaveBeenCalledWith(value);
    await vi.waitFor(() => expect(w.find("[role=status]").text()).toBe("The password was copied."));
    await w.findAll("input")[0]?.setValue(`${value}x`);
    expect(w.find("code").exists()).toBe(false);
  });
});
