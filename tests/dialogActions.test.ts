// The shared dialog action row: wraps, never clips a long label (B-261124-ui-dialog-actions-text-fit).
// jsdom has no layout, so the wrapping rules are asserted on the shipped CSS and the structure on the mounted dialogs;
// a pixel check at 360/480/768 px belongs to a browser run (B-261112-ui-test-layers).
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineComponent, h, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DiscardDialog, UiConfirmDialog, UiDetailsDialog, UiFormDialog, useUnsavedGuard } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);
beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

const css = readFileSync(resolve(process.cwd(), "src/dialogActions.css"), "utf8");
const global = { plugins: [vuetify()] };
const long = "Підтвердити ключем доступу, будь ласка";
const actions = (): HTMLElement | null => document.body.querySelector<HTMLElement>(".ui-dialog-actions");

describe("dialog action row", () => {
  it("ships wrapping rules: wrap, gap, wrapping labels, stacked under 480 px", () => {
    expect(css).toMatch(/\.ui-dialog-actions\s*\{[^}]*flex-wrap: wrap/u);
    expect(css).toMatch(/\.ui-dialog-actions\s*\{[^}]*gap: 8px/u);
    expect(css).toMatch(/\.v-btn\s*\{[^}]*min-width: 0[^}]*white-space: normal/u);
    expect(css).toMatch(/@media \(max-width: 480px\)[\s\S]*flex-direction: column/u);
    expect(css).toMatch(/--destructive\s*\{\s*flex-direction: column-reverse/u);
    expect(css).not.toMatch(/(?<![-\w])width: \d+px/u);
  });

  it("is used by UiConfirmDialog with an alt slot before Cancel and the primary action last", async () => {
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(
            UiConfirmDialog,
            { modelValue: true, title: "Confirm", confirmLabel: long, cancelLabel: long, destructive: true },
            { alt: () => h("button", { id: "passkey", type: "button" }, long) },
          ),
      }),
      { global },
    );
    await new Promise((r) => setTimeout(r));
    const row = actions();
    expect(row?.classList.contains("ui-dialog-actions--destructive")).toBe(true);
    const ids = [...(row?.querySelectorAll("button") ?? [])].map((b) => b.id || b.dataset["testid"]);
    expect(ids).toEqual(["passkey", "confirm-cancel", "confirm-ok"]);
    expect(await axe.run(document.body, { ...axeOptions, ...dialogAxeContext })).toHaveProperty("violations", []);
  });

  it("is used by UiFormDialog (alt slot) and UiDetailsDialog", async () => {
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(
            UiFormDialog,
            { modelValue: true, name: "t-fit", title: "Edit", submitLabel: long, valid: true, onSubmit: () => undefined },
            { alt: () => h("button", { id: "alt" }, long) },
          ),
      }),
      { global },
    );
    await new Promise((r) => setTimeout(r));
    expect(actions()?.querySelector("#alt")).not.toBeNull();
    cleanup();
    mountAttached(defineComponent({ setup: () => () => h(UiDetailsDialog, { modelValue: true, title: long, sections: [] }) }), { global });
    await new Promise((r) => setTimeout(r));
    expect(actions()?.querySelector("[data-testid=details-close]")).not.toBeNull();
  });

  it("is used by DiscardDialog, and the unsaved badge has its own line class", async () => {
    const open = ref(true);
    const Host = defineComponent({
      setup() {
        const guard = useUnsavedGuard(open, () => ({ a: 1 }));
        guard.confirming.value = true;
        return () => h(DiscardDialog, { guard });
      },
    });
    mountAttached(Host, { global });
    await new Promise((r) => setTimeout(r));
    expect(actions()?.classList.contains("ui-dialog-actions--destructive")).toBe(true);
    expect(readFileSync(resolve(process.cwd(), "src/dialog.css"), "utf8")).toMatch(/ui-dialog-title__badge[^}]*display: flex/u);
    expect(css).not.toContain("overflow: hidden");
  });
});
