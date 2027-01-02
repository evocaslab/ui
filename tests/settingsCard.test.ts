import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { h } from "vue";

import { UiPageSettings, UiPasswordField, UiSettingsCard, UiTextField } from "../src";
import AccountSettingsExample from "../demo/examples/AccountSettingsExample.vue";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const css = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");

describe("UiSettingsCard saving rule", () => {
  it("auto mode has no Save button and shows Saved with Undo that emits undo", async () => {
    const card = mountAttached(UiSettingsCard, { props: { title: "Profile", status: "saved", undoable: true }, slots: { default: () => h("p", "fields") } });
    expect(card.find("button[type=submit]").exists()).toBe(false);
    expect(card.find("form").exists()).toBe(false);
    expect(card.get("[role=status]").text()).toBe("Saved");
    await card.get(".ui-settings-card__undo").trigger("click");
    expect(card.emitted("undo")).toHaveLength(1);
    expect(await axe.run(card.element as HTMLElement, axeOptions).then((r) => r.violations)).toEqual([]);
  });

  it("explicit mode is one autocomplete-off form with one Save that emits save", async () => {
    const card = mountAttached(UiSettingsCard, { props: { title: "Secret", mode: "explicit" } });
    expect(card.element.tagName).toBe("FORM");
    expect(card.attributes("autocomplete")).toBe("off");
    expect(card.findAll("button[type=submit]")).toHaveLength(1);
    expect(card.find(".ui-settings-card__undo").exists()).toBe(false);
    await card.trigger("submit");
    expect(card.emitted("save")).toHaveLength(1);
    const busy = mountAttached(UiSettingsCard, { props: { title: "Secret", mode: "explicit", status: "saving" } });
    expect(busy.get("button[type=submit]").attributes("aria-disabled")).toBe("true");
  });

  it("announces an error", () => {
    const card = mountAttached(UiSettingsCard, { props: { title: "Profile", status: "error", error: "Not saved" } });
    expect(card.get("[role=alert]").text()).toBe("Not saved");
  });
});

describe("UiPageSettings dirty bar", () => {
  const props = { title: "Settings", status: "ready" as const, sections: [{ id: "a", label: "A" }] };
  it("shows Unsaved changes with Save and Discard only while dirty", async () => {
    const page = mountAttached(UiPageSettings, { props });
    expect(page.text()).not.toContain("Unsaved changes");
    page.unmount();
    const dirty = mountAttached(UiPageSettings, { props: { ...props, dirty: true } });
    expect(dirty.text()).toContain("Unsaved changes");
    const buttons = dirty.findAll(".ui-page__actionbar button");
    await buttons[0]?.trigger("click");
    await buttons[1]?.trigger("click");
    expect(dirty.emitted("discard")).toHaveLength(1);
    expect(dirty.emitted("save")).toHaveLength(1);
    expect(await axe.run(dirty.element as HTMLElement, axeOptions).then((r) => r.violations)).toEqual([]);
  });
});

describe("autocomplete attributes", () => {
  const auto = (component: object, props: Record<string, unknown>, attrs: Record<string, unknown> = {}): string | null =>
    mountAttached(component, { props: { label: "L", ...props }, attrs }).get("input").attributes("autocomplete") ?? null;
  it("gives each field the right default", () => {
    expect(auto(UiTextField, { kind: "username" })).toBe("username");
    expect(auto(UiTextField, { kind: "email" })).toBe("email");
    expect(auto(UiTextField, { kind: "newEmail" })).toBe("off");
    expect(auto(UiPasswordField, {})).toBe("current-password");
    expect(auto(UiPasswordField, {}, { autocomplete: "new-password" })).toBe("new-password");
  });
});

describe("Account example", () => {
  it("labels every field, mixes no saving rules in a card, lays out in two columns and passes axe", async () => {
    const page = mountAttached(AccountSettingsExample);
    for (const input of page.findAll("input, select, textarea")) {
      const el = input.element as HTMLInputElement;
      expect(el.labels?.length ?? 0, el.outerHTML).toBeGreaterThan(0);
      expect(el.labels?.[0]?.textContent?.trim()).not.toBe("");
    }
    for (const card of page.findAll(".ui-settings-card")) {
      const explicit = card.element.tagName === "FORM";
      expect(card.findAll("button[type=submit]").length).toBe(explicit ? 1 : 0);
    }
    expect(page.find("form[autocomplete=off] input[type=email]").attributes("autocomplete")).toBe("off");
    expect(await axe.run(document.body, axeOptions).then((r) => r.violations)).toEqual([]);
  });

  it("styles: two columns above 1000 px, wrapping labels, muted help text at 13 px or more", () => {
    const pages = css("src/pages/pages.css");
    expect(pages).toMatch(/min-width: 1000px\) \{ \.ui-page__cards \{ grid-template-columns: repeat\(2/u);
    expect(pages).toMatch(/\.ui-page__sections a \{[^}]*overflow-wrap: anywhere/u);
    expect(pages).not.toMatch(/\.ui-page__section-note \{[^}]*opacity/u);
    const hint = /\.ui-field__hint \{([^}]*)\}/u.exec(css("src/forms/fields.css"))?.[1] ?? "";
    expect(hint).not.toContain("opacity");
    expect(hint).toContain("color:");
    expect(Number(/font-size: ([\d.]+)rem/u.exec(hint)?.[1]) * 16).toBeGreaterThanOrEqual(13);
  });
});
