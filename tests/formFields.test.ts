import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";

import { UiPasswordField, UiTextField, uiShellConfigKey } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

function input(wrapper: { find: (s: string) => { element: Element } }): HTMLInputElement {
  const el = wrapper.find("input").element;
  if (!(el instanceof HTMLInputElement)) throw new Error("no input");
  return el;
}

describe("UiTextField multiline", () => {
  it("renders a labelled textarea with rows and the value", async () => {
    const w = mountAttached(UiTextField, { props: { label: "Notes", multiline: true, rows: 5, modelValue: "a" } });
    const area = w.find("textarea");
    expect(area.exists()).toBe(true);
    expect(w.find("input").exists()).toBe(false);
    expect(area.attributes("rows")).toBe("5");
    expect(area.element.value).toBe("a");
    await area.setValue("b");
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual(["b"]);
    expect(w.find("label").attributes("for")).toBe(area.attributes("id"));
  });
});

describe("UiTextField variant filled", () => {
  it("marks the filled look, floats the label with a value and passes through UiPasswordField", async () => {
    const w = mountAttached(UiTextField, { props: { label: "Name", variant: "filled" } });
    expect(w.classes()).toContain("ui-field--filled");
    expect(w.classes()).not.toContain("ui-field--floated");
    await w.find("input").setValue("Ada");
    expect(w.classes()).toContain("ui-field--floated");
    const p = mountAttached(UiPasswordField, { props: { label: "Password", variant: "filled" } });
    expect(p.classes()).toContain("ui-field--filled");
    const results = await axe.run(w.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });
});

describe("UiTextField", () => {
  it("links the label and gives each kind its icon, type, inputmode and autocomplete", () => {
    const table: [string, string, string | null, string | null][] = [
      ["username", "text", null, "username"],
      ["email", "email", null, "email"],
      ["code", "text", "numeric", "one-time-code"],
      ["search", "search", null, "off"],
      ["tel", "tel", null, "tel"],
      ["url", "url", null, "url"],
    ];
    for (const [kind, type, mode, auto] of table) {
      const w = mountAttached(UiTextField, { props: { label: "Field", kind } });
      const el = input(w);
      expect(el.type).toBe(type);
      expect(el.getAttribute("inputmode")).toBe(mode);
      expect(el.getAttribute("autocomplete")).toBe(auto);
      expect(w.find("label").attributes("for")).toBe(el.id);
      expect(w.find("svg").attributes("aria-hidden")).toBe("true");
      w.unmount();
    }
  });

  it("has no icon for plain text or icon=none, and lets attributes win over the kind", () => {
    expect(mountAttached(UiTextField, { props: { label: "A" } }).find("svg").exists()).toBe(false);
    expect(mountAttached(UiTextField, { props: { label: "A", kind: "email", icon: "none" } }).find("svg").exists()).toBe(false);
    const w = mountAttached(UiTextField, { props: { label: "A", kind: "email" }, attrs: { autocomplete: "off", name: "x", required: true } });
    expect(input(w).getAttribute("autocomplete")).toBe("off");
    expect(input(w).name).toBe("x");
    expect(input(w).required).toBe(true);
  });

  it("binds v-model, and describes the hint and the error", async () => {
    const w = mountAttached(UiTextField, { props: { label: "A", hint: "Hint text", error: "Error text", modelValue: "a" } });
    await w.find("input").setValue("b");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["b"]);
    const el = input(w);
    expect(el.getAttribute("aria-invalid")).toBe("true");
    const ids = (el.getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual(["Hint text", "Error text"]);
  });

  it("shows a list of errors, all read with the field, and forwards data-testid to the input", async () => {
    const w = mountAttached(UiTextField, {
      props: { label: "A", errors: ["Too short.", "Needs a digit."] },
      attrs: { "data-testid": "pw" },
    });
    const el = input(w);
    expect(el.getAttribute("data-testid")).toBe("pw");
    expect(w.attributes("data-testid")).toBeUndefined();
    expect(el.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent).toBe("Too short.Needs a digit.");
    expect(w.findAll(".ui-field__error")).toHaveLength(2);
    const results = await axe.run(w.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("is axe clean with hint and error", async () => {
    const w = mountAttached(UiTextField, { props: { label: "E-mail", kind: "email", hint: "Hint", error: "Bad" } });
    const results = await axe.run(w.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("styles a 44 px box with CSS variables to customize", () => {
    const css = readFileSync(resolve(process.cwd(), "src/forms/fields.css"), "utf8");
    expect(css).toContain("var(--ui-field-height, 44px)");
    expect(css).toContain("--ui-field-radius");
    expect(css).toContain("--ui-field-error");
    expect(css).toContain("var(--ui-field-bg, Canvas)");
    expect(css).toContain("var(--ui-field-fg, CanvasText)");
    expect(css).toContain("::-ms-reveal");
  });

  it("keeps a filled label clear of the end controls, wrapped and never cut (B-261127-quantity-field-filled-label-overlap)", () => {
    const css = readFileSync(resolve(process.cwd(), "src/forms/fields.css"), "utf8");
    expect(css).not.toContain("text-overflow: ellipsis");
    expect(css).toContain(".ui-field--filled:has(.ui-field__end) .ui-field__label { margin-inline-end: 3.5rem; }");
    expect(css).toContain(":has(.ui-field__end > :nth-child(2), .ui-field__end ~ .ui-field__end) .ui-field__label { margin-inline-end: 6.25rem; }");
  });
});

describe("UiPasswordField", () => {
  it("is masked first, with a lock, a real button and autocomplete=current-password", () => {
    const w = mountAttached(UiPasswordField, { props: { label: "Password" } });
    const el = input(w);
    expect(el.type).toBe("password");
    expect(el.getAttribute("autocomplete")).toBe("current-password");
    expect(w.find("svg").attributes("aria-hidden")).toBe("true");
    const button = w.find("button");
    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("aria-label")).toBe("Show the password");
    expect(button.attributes("aria-pressed")).toBeUndefined();
    expect(el.hasAttribute("aria-live")).toBe(false);
  });

  it("toggles with the button and renames it", async () => {
    const w = mountAttached(UiPasswordField, { props: { label: "Password" } });
    await w.find("button").trigger("click");
    expect(input(w).type).toBe("text");
    expect(w.find("button").attributes("aria-label")).toBe("Hide the password");
    await w.find("button").trigger("click");
    expect(input(w).type).toBe("password");
  });

  it("hides again on Enter and when the form is submitted", async () => {
    const w = mountAttached(UiPasswordField, { props: { label: "Password" } });
    await w.find("button").trigger("click");
    await w.find("input").trigger("keydown.enter");
    expect(input(w).type).toBe("password");

    const form = document.createElement("form");
    document.body.append(form);
    const inForm = mountAttached(UiPasswordField, { props: { label: "Password" }, attachTo: form });
    await inForm.find("button").trigger("click");
    expect(input(inForm).type).toBe("text");
    form.dispatchEvent(new Event("submit"));
    await nextTick();
    expect(input(inForm).type).toBe("password");
    form.remove();
  });

  it("takes new-password, never blocks paste, and translates its texts", async () => {
    const w = mountAttached(UiPasswordField, {
      props: { label: "Password" },
      attrs: { autocomplete: "new-password" },
      global: { provide: { [uiShellConfigKey as symbol]: { text: { showPassword: "Показати пароль" } } } },
    });
    expect(input(w).getAttribute("autocomplete")).toBe("new-password");
    expect(w.find("button").attributes("aria-label")).toBe("Показати пароль");
    const paste = new Event("paste", { cancelable: true });
    input(w).dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(false);
  });

  it("is axe clean, shown and masked", async () => {
    const w = mountAttached(UiPasswordField, { props: { label: "Password", hint: "At least 12 characters." } });
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await w.find("button").trigger("click");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});
