import { afterEach, describe, expect, it } from "vitest";

import { focusFirstField, isSubmitShortcut } from "../src";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("form key helpers (public)", () => {
  it("treats Ctrl+Enter and Cmd+Enter as submit, plain Enter not", () => {
    expect(isSubmitShortcut(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true }))).toBe(true);
    expect(isSubmitShortcut(new KeyboardEvent("keydown", { key: "Enter", metaKey: true }))).toBe(true);
    expect(isSubmitShortcut(new KeyboardEvent("keydown", { key: "Enter" }))).toBe(false);
  });

  it("does not submit while an input method composes (that Enter confirms the text)", () => {
    expect(isSubmitShortcut(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, isComposing: true }))).toBe(false);
    expect(isSubmitShortcut(new KeyboardEvent("keydown", { key: "Enter", metaKey: true, isComposing: true }))).toBe(false);
  });

  it("focuses the first enabled field, and leaves a focus already inside", () => {
    document.body.innerHTML = '<form><input type="hidden"><input disabled><input id="a"><input id="b"></form>';
    const form = document.querySelector("form");
    focusFirstField(form);
    expect(document.activeElement?.id).toBe("a");
    document.getElementById("b")?.focus();
    focusFirstField(form);
    expect(document.activeElement?.id).toBe("b");
    expect(() => focusFirstField(undefined)).not.toThrow();
  });
});
