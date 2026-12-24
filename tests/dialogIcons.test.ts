import { flushPromises } from "@vue/test-utils";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineComponent, h, ref } from "vue";
import { afterEach, describe, expect, it } from "vitest";

import {
  DialogTitle,
  MovableDialog,
  UiAboutDialog,
  UiConfirmDialog,
  UiDetailsDialog,
  UiFormDialog,
  UiImportDialog,
  UiStepUpDialog,
  UiTotpReplaceDialog,
  uiDialogConfigKey,
} from "../src";
import { DEFAULT_ICONS } from "../src/dialogs/dialogText";
import { UI_ICONS } from "../src/icons";
import { cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((file) => /\.(?:ts|vue)$/u.test(file));
}

describe("dialog icons without a font or mapping", () => {
  it("leaves no mdi- default name anywhere in src/", () => {
    const root = resolve(process.cwd(), "src");
    const offenders = sourceFiles(root).filter((file) => {
      const content = readFileSync(resolve(root, file), "utf8");
      // Comments explaining overrides may mention `mdi-*`; string literals with a concrete icon name may not.
      return /["']mdi-[a-z0-9-]+["']/u.test(content);
    });
    expect(offenders).toEqual([]);
  });

  it("names every default dialog icon by a meaning the kit draws as an SVG path", () => {
    for (const [name, value] of Object.entries(DEFAULT_ICONS)) {
      expect(Object.hasOwn(UI_ICONS, value), name).toBe(true);
    }
  });

  it("renders inline SVG icons in DialogTitle without any Vuetify icon mapping", async () => {
    const open = ref(true);
    const Host = defineComponent({
      setup() {
        return () =>
          h(MovableDialog, { name: "svg-title", modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v) }, () =>
            h("div", { class: "v-card" }, [
              h(DialogTitle, { icon: "info", onClose: () => (open.value = false) }, () => "Info"),
              h("p", "Body"),
            ]),
          );
      },
    });
    mountAttached(Host, { global: { plugins: [vuetify()] } });
    await flushPromises();
    expect(document.querySelector("[data-testid=dialog-icon] svg path")?.getAttribute("d")).toBe(UI_ICONS.info);
    expect(document.querySelector("[data-testid=dialog-fullscreen] svg path")?.getAttribute("d")).toBe(UI_ICONS.fullscreen);
    expect(document.querySelector("[data-testid=dialog-close] svg path")?.getAttribute("d")).toBe(UI_ICONS.close);
    expect(document.querySelector("[role=dialog] .mdi")).toBeNull();
  });

  it("still accepts an mdi-* override through uiDialogConfigKey", async () => {
    const open = ref(true);
    const Host = defineComponent({
      setup() {
        return () =>
          h(MovableDialog, { name: "override", modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v) }, () =>
            h("div", { class: "v-card" }, [
              h(DialogTitle, { onClose: () => (open.value = false) }, () => "Custom"),
              h("p", "Body"),
            ]),
          );
      },
    });
    mountAttached(Host, {
      global: {
        plugins: [vuetify()],
        provide: { [uiDialogConfigKey as symbol]: { icons: { close: "mdi-star" } } },
      },
    });
    await flushPromises();
    expect(document.querySelector("[data-testid=dialog-close] .mdi-star")).not.toBeNull();
  });

  it.each([
    [
      "UiConfirmDialog",
      () => h(UiConfirmDialog, { modelValue: true, title: "Delete item?", destructive: true }),
    ],
    [
      "UiFormDialog",
      () => h(UiFormDialog, { modelValue: true, name: "f", title: "Edit", submitLabel: "Save" }),
    ],
    [
      "UiDetailsDialog",
      () => h(UiDetailsDialog, { modelValue: true, title: "Details", sections: [] }),
    ],
    [
      "UiImportDialog",
      () =>
        h(UiImportDialog, {
          modelValue: true,
          name: "imp",
          title: "Import",
          check: () => Promise.resolve({ rows: 0, errors: [] }),
          importer: () => Promise.resolve(),
        }),
    ],
    [
      "UiAboutDialog",
      () => h(UiAboutDialog, { modelValue: true, title: "About" }),
    ],
    [
      "UiStepUpDialog",
      () => h(UiStepUpDialog, { modelValue: true }),
    ],
    [
      "UiTotpReplaceDialog",
      () => h(UiTotpReplaceDialog, { modelValue: true, qrSvg: "<svg />", secret: "SECRET" }),
    ],
  ] as const)("renders SVG icons in %s with no icon font", async (_name, render) => {
    mountAttached(defineComponent({ setup: () => render }), { global: { plugins: [vuetify()] } });
    await flushPromises();
    const paths = document.querySelectorAll("[role=dialog] svg path[d]");
    expect(paths.length).toBeGreaterThanOrEqual(1);
    expect(document.querySelector("[role=dialog] .mdi")).toBeNull();
  });
});
