// The framework-free kit layer (src/static/ui.js, ui.css): ui-theme-switch and ui-copy, size, key parity, axe.
import axe from "axe-core";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_THEME_KEY } from "../src/theme/theme";
import { axeOptions } from "./helpers";

const script = resolve(process.cwd(), "src/static/ui.js");
const source = readFileSync(script, "utf8");
/** The written size number: growth needs a new number here and in docs/static-layer.md. */
const MAX_BYTES = 12 * 1024;

const markup = `<ui-theme-switch><fieldset><legend>Theme</legend>
  <label><input type="radio" name="ui-theme" value="light" />Light</label>
  <label><input type="radio" name="ui-theme" value="dark" />Dark</label>
  <label><input type="radio" name="ui-theme" value="system" checked />System</label></fieldset></ui-theme-switch>
<code id="t">npm i x</code>
<ui-copy data-target="#t"><button type="button"><span data-when="idle">Copy</span><span data-when="copied" role="status">Copied</span></button></ui-copy>`;

let dark = false;
let loaded = false;

function mount(): void {
  document.body.innerHTML = markup;
  if (!loaded) {
    (0, eval)(source);
    loaded = true;
  }
}
const radio = (value: string): HTMLInputElement => {
  const found = document.querySelector<HTMLInputElement>(`input[value=${value}]`);
  if (found === null) throw new Error(`no radio ${value}`);
  return found;
};

beforeEach(() => {
  dark = false;
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  vi.stubGlobal("matchMedia", () => ({ matches: dark, addEventListener: () => undefined }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("static layer: script", () => {
  it("stays under its written size number and uses the same storage key as the Vue switch", () => {
    expect(statSync(script).size).toBeLessThan(MAX_BYTES);
    expect(source).toContain(`"${DEFAULT_THEME_KEY}"`);
  });

  it("has no eval, network or inline handler", () => {
    expect(source).not.toMatch(/\beval\(|fetch\(|XMLHttpRequest|\bon\w+=/);
  });
});

describe("ui-about", () => {
  // jsdom has no <dialog> modal support: stub showModal/close and assert the element calls them.
  function mountAbout(): { dialog: HTMLDialogElement; showModal: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> } {
    document.body.innerHTML = `${markup}<ui-about><button type="button" data-open>About</button>
      <dialog aria-labelledby="t1"><h3 id="t1">About</h3><form method="dialog"><button>Close</button></form></dialog></ui-about>`;
    if (!loaded) {
      (0, eval)(source);
      loaded = true;
    }
    const dialog = document.querySelector("dialog");
    if (dialog === null) throw new Error("no dialog");
    const showModal = vi.fn();
    const close = vi.fn();
    Object.assign(dialog, { showModal, close });
    return { dialog, showModal, close };
  }

  it("opens the dialog as a modal from the opener button", () => {
    const { showModal } = mountAbout();
    document.querySelector<HTMLButtonElement>("button[data-open]")?.click();
    expect(showModal).toHaveBeenCalledOnce();
  });

  it("closes on a click on the backdrop (the dialog element itself) but not on its content", () => {
    const { dialog, close } = mountAbout();
    dialog.querySelector("h3")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(close).not.toHaveBeenCalled();
    dialog.getBoundingClientRect = () => new DOMRect(100, 100, 200, 100);
    // A click in the dialog's own padding also has the dialog as its target.
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 105, clientY: 105 }));
    expect(close).not.toHaveBeenCalled();
    dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 10, clientY: 10 }));
    expect(close).toHaveBeenCalledOnce();
  });
});

describe("ui-theme-switch", () => {
  it("applies a stored choice at start and checks its radio", () => {
    localStorage.setItem(DEFAULT_THEME_KEY, "dark");
    mount();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(radio("dark").checked).toBe(true);
  });

  it("follows the OS for system and stores light and dark", () => {
    dark = true;
    mount();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    const light = radio("light");
    light.checked = true;
    light.dispatchEvent(new Event("change", { bubbles: true }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(localStorage.getItem(DEFAULT_THEME_KEY)).toBe("light");
    const system = radio("system");
    system.checked = true;
    system.dispatchEvent(new Event("change", { bubbles: true }));
    expect(localStorage.getItem(DEFAULT_THEME_KEY)).toBeNull();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("works with storage blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    mount();
    const choice = radio("dark");
    choice.checked = true;
    choice.dispatchEvent(new Event("change", { bubbles: true }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    vi.restoreAllMocks();
  });
});

describe("ui-copy", () => {
  it("copies the target's text and shows the copied state for a moment", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount();
    document.querySelector("button")?.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith("npm i x");
    expect(document.querySelector("ui-copy")?.getAttribute("data-state")).toBe("copied");
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("shows the failed state when the clipboard is missing", () => {
    mount();
    document.querySelector("button")?.click();
    expect(document.querySelector("ui-copy")?.getAttribute("data-state")).toBe("failed");
  });
});

describe("static layer: accessibility", () => {
  it("the example markup passes axe", async () => {
    mount();
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations).toEqual([]);
  });
});
