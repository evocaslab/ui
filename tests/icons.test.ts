import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defineComponent, h, type Component, type VNode } from "vue";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  DialogTitle,
  UI_ICONS,
  UiAboutDialog,
  UiActionButton,
  UiAuthCard,
  UiConfirmDialog,
  UiCopyButton,
  UiDetailsDialog,
  UiFormDialog,
  UiIconButton,
  UiImportDialog,
  UiPageHelp,
  UiRefreshButton,
  uiDialogConfigKey,
  uiIconsKey,
} from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** The `d` of each path drawn inside `selector`. */
const paths = (selector: string): string[] => [...document.querySelectorAll(`${selector} svg path`)].map((path) => path.getAttribute("d") ?? "");

async function show(render: () => VNode, provide: object = {}): Promise<void> {
  const Host = defineComponent({ setup: () => render });
  // The default Vuetify icon set draws class names of an icon font that is not loaded: only an SVG path shows.
  mountAttached(Host, { global: { plugins: [vuetify()], provide } });
  await flushPromises();
}

const model = { modelValue: true };
const dialog = (component: Component, props: object): (() => VNode) => () => h(component, { ...model, ...props });

describe("icons by meaning", () => {
  it("has an SVG path for every meaning", () => {
    expect(Object.keys(UI_ICONS)).toEqual(
      expect.arrayContaining(["save", "delete", "edit", "add", "refresh", "search", "settings", "copy", "close", "back", "download", "upload", "warning", "info", "success", "error"]),
    );
    for (const [name, path] of Object.entries(UI_ICONS)) expect(path, name).toMatch(/^M[\d\s,.a-zA-Z-]+$/);
  });

  it("leaves no icon font name as a default in src", () => {
    const root = resolve(process.cwd(), "src");
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) => /\.(ts|vue|js)$/.test(file));
    const found = files.filter((file) => /["']mdi-/.test(readFileSync(join(root, file), "utf8")));
    expect(found).toEqual([]);
  });

  const dialogs: [string, () => VNode][] = [
    ["form", dialog(UiFormDialog, { name: "f", title: "Edit", submitLabel: "Save", error: "No" })],
    ["details", dialog(UiDetailsDialog, { title: "Devices", sections: [] })],
    ["confirm", dialog(UiConfirmDialog, { title: "Delete?", destructive: true, error: "No" })],
    ["about", dialog(UiAboutDialog, {})],
    ["import", dialog(UiImportDialog, { name: "i", title: "Import", check: () => Promise.resolve({ rows: 0, errors: [] }), importer: () => Promise.resolve() })],
    ["auth card", () => h(UiAuthCard, { title: "Sign in", submitLabel: "Sign in", error: "No" })],
    ["page help", () => h(UiPageHelp, { help: { title: "Help" } })],
  ];

  it.each(dialogs)("draws every icon of the %s without a font or a mapping", async (_name, render) => {
    await show(render);
    const icons = [...document.querySelectorAll(".v-icon")];
    expect(icons.length).toBeGreaterThan(0);
    for (const icon of icons) {
      expect(icon.querySelector("svg path")?.getAttribute("d"), icon.outerHTML).toMatch(/^M/);
      expect(icon.getAttribute("aria-hidden")).toBe("true");
    }
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("draws the title icon of a form dialog by its meaning", async () => {
    await show(dialog(UiFormDialog, { name: "f", title: "Edit", submitLabel: "Save" }));
    expect(paths("[data-testid=dialog-icon]")).toEqual([UI_ICONS.edit]);
    expect(paths("[data-testid=form-submit]")).toEqual([UI_ICONS.confirm]);
  });

  it("takes an app-wide override for single icons and keeps the others", async () => {
    await show(dialog(UiFormDialog, { name: "f", title: "Edit", submitLabel: "Save" }), { [uiIconsKey as symbol]: { edit: "M1 1h2" } });
    expect(paths("[data-testid=dialog-icon]")).toEqual(["M1 1h2"]);
    expect(paths("[data-testid=form-submit]")).toEqual([UI_ICONS.confirm]);
  });

  it("lets an explicit icon prop win, as a meaning or as a path", async () => {
    await show(dialog(UiFormDialog, { name: "f", title: "Edit", submitLabel: "Save", icon: "delete", submitIcon: "M2 2h3" }), {
      [uiIconsKey as symbol]: { delete: "M3 3h1" },
    });
    expect(paths("[data-testid=dialog-icon]")).toEqual(["M3 3h1"]);
    expect(paths("[data-testid=form-submit]")).toEqual(["M2 2h3"]);
  });

  it("passes a name an app uses today to Vuetify unchanged", async () => {
    await show(() => h(DialogTitle, { icon: "mdi-bell" }, () => "Title"));
    expect(document.querySelector("[data-testid=dialog-icon]")?.className).toContain("mdi-bell");
  });

  it("lets the dialog config win over the app-wide icons", async () => {
    await show(() => h(DialogTitle, { onClose: () => undefined }, () => "Title"), {
      [uiDialogConfigKey as symbol]: { icons: { close: "M4 4h1" } },
      [uiIconsKey as symbol]: { close: "M5 5h1" },
    });
    expect(paths("[data-testid=dialog-close]")).toEqual(["M4 4h1"]);
  });

  it("takes meanings on the plain buttons", async () => {
    await show(
      () =>
        h("div", [
          h(UiActionButton, { icon: "save" }, () => "Save"),
          h(UiIconButton, { icon: "delete", name: "Delete row 1", tip: "Delete" }),
          h(UiActionButton, { icon: "M6 6h1" }, () => "Own"),
          h(UiCopyButton, { value: "a", label: "token" }),
        ]),
      { [uiIconsKey as symbol]: { copy: "M7 7h1" } },
    );
    expect(paths(".ui-action")).toEqual([UI_ICONS.save, UI_ICONS.delete, "M6 6h1"]);
    expect(paths(".ui-copy")).toEqual(["M7 7h1"]);
  });

  it("shows the refresh icon without a slot, and only the icon when compact", async () => {
    await show(() => h(UiRefreshButton, { storageKey: "a", compact: true }));
    const button = document.querySelector(".ui-refresh button");
    expect(paths(".ui-refresh button")).toEqual([UI_ICONS.refresh]);
    expect(button?.textContent?.trim()).toBe("");
    expect(button?.getAttribute("aria-label")).toBe("Refresh");
  });

  it("draws no icon for a meaning overridden with an empty string", async () => {
    await show(() => h("div", [h(UiActionButton, { icon: "save" }, () => "Save"), h(UiRefreshButton, { storageKey: "a", compact: true })]), {
      [uiIconsKey as symbol]: { save: "", refresh: "" },
    });
    expect(document.querySelector("svg")).toBeNull();
    expect(document.querySelector(".ui-refresh button")?.textContent?.trim()).toBe("Refresh");
  });
});

describe("a hidden meaning on an icon-only control", () => {
  const hidden = { [uiIconsKey as symbol]: { delete: "", copy: "", close: "", help: "" } };

  it("keeps the kit's icon on UiIconButton, UiCopyButton and an unlabelled UiActionButton", async () => {
    await show(
      () =>
        h("div", [
          h(UiIconButton, { icon: "delete", name: "Delete row", tip: "Delete" }),
          h(UiCopyButton, { value: "x", label: "id" }),
          h(UiActionButton, { icon: "delete", "aria-label": "Delete" }),
        ]),
      hidden,
    );
    expect(paths(".ui-action--icon")).toEqual([UI_ICONS.delete]);
    expect(paths(".ui-copy")).toEqual([UI_ICONS.copy]);
    expect(paths('.ui-action[aria-label="Delete"]:not(.ui-action--icon)')).toEqual([UI_ICONS.delete]);
  });

  it("hides it where words stay", async () => {
    await show(() => h("div", [h(UiActionButton, { icon: "delete" }, () => "Delete"), h(UiCopyButton, { value: "x", label: "id", text: "Copy id" })]), hidden);
    expect(paths(".ui-action")).toEqual([]);
  });

  it("keeps the close button of a dialog title", async () => {
    await show(() => h(DialogTitle, { onClose: () => undefined }, () => "Title"), hidden);
    expect(paths("[data-testid=dialog-close]")).toEqual([UI_ICONS.close]);
  });
});
