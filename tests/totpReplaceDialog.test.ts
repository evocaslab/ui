import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { VDialog } from "vuetify/components";

import { SHELL_TEXT_UK, UiTotpReplaceDialog, uiShellConfigKey } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);
beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

const QR = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>';
const global = { plugins: [vuetify()] };
const q = <T extends HTMLElement>(selector: string): T | null => document.body.querySelector<T>(selector);
const esc = (): boolean => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

function mountDialog(props: Record<string, unknown> = {}) {
  return mountAttached(UiTotpReplaceDialog, {
    props: { modelValue: true, qrSvg: QR, secret: "JBSWY3DPEHPK3PXP", ...props },
    global,
  });
}

describe("UiTotpReplaceDialog", () => {
  it("shows the QR, secret, reassurance text, and is axe clean", async () => {
    mountDialog();
    await flushPromises();
    const dialog = q("[role=dialog]");
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("Replace authenticator app");
    expect(dialog?.textContent).toContain("current authenticator app keeps working until you confirm a code from the new one");
    const img = q<HTMLImageElement>(".ui-totp__qr");
    expect(img?.getAttribute("src")).toMatch(/^data:image\/svg\+xml;charset=utf-8,/u);
    expect(img?.getAttribute("alt")).not.toBe("");
    expect(q(".ui-totp__secret code")?.textContent).toBe("JBSWY3DPEHPK3PXP");
    expect(q(".ui-totp form")).toBeNull();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("focuses the code field on open and submits only a 6-digit code via Ctrl+Enter or button", async () => {
    const w = mountDialog();
    await flushPromises();
    w.findComponent(VDialog).vm.$emit("afterEnter");
    await flushPromises();
    const input = q<HTMLInputElement>("input[name=otp]")!;
    expect(document.activeElement).toBe(input);

    const submit = q<HTMLButtonElement>("[data-testid=form-submit]")!;
    expect(submit.disabled).toBe(true);
    // Plain Enter is the browser's implicit submission: the field and the submit button share one form.
    expect(submit.type).toBe("submit");
    expect(submit.form).not.toBeNull();
    expect(input.form).toBe(submit.form);

    input.value = "12345";
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    expect(submit.disabled).toBe(true);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
    await flushPromises();
    expect(w.emitted("submit")).toBeUndefined();

    input.value = "123456";
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    expect(submit.disabled).toBe(false);
    expect(w.emitted("update:code")?.at(-1)).toEqual(["123456"]);

    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
    await flushPromises();
    expect(w.emitted("submit")).toEqual([["123456"]]);

    submit.click();
    await flushPromises();
    expect(w.emitted("submit")).toEqual([["123456"], ["123456"]]);
  });

  it("emits cancel once on Cancel, Esc and dialog close, and clears code on close", async () => {
    const open = ref(true);
    const code = ref("123456");
    const cancelled = ref(0);
    const Host = defineComponent({
      setup: () => () =>
        h(UiTotpReplaceDialog, {
          modelValue: open.value,
          "onUpdate:modelValue": (v: boolean) => (open.value = v),
          code: code.value,
          "onUpdate:code": (v: string) => (code.value = v),
          qrSvg: QR,
          secret: "SECRET",
          onCancel: () => (cancelled.value += 1),
        }),
    });
    const w = mountAttached(Host, { global });
    await flushPromises();

    q<HTMLButtonElement>("[data-testid=form-cancel]")!.click();
    await flushPromises();
    expect(open.value).toBe(false);
    expect(cancelled.value).toBe(1);
    expect(code.value).toBe("");

    open.value = true;
    await flushPromises();
    esc();
    await flushPromises();
    expect(open.value).toBe(false);
    expect(cancelled.value).toBe(2);

    open.value = true;
    await flushPromises();
    w.findComponent(VDialog).vm.$emit("update:modelValue", false);
    await flushPromises();
    expect(open.value).toBe(false);
    expect(cancelled.value).toBe(3);

    open.value = true;
    await flushPromises();
    open.value = false;
    await flushPromises();
    expect(cancelled.value).toBe(3);
  });

  it("blocks submit and Esc while busy, and shows the error alert", async () => {
    const w = mountDialog({ code: "123456", busy: true, error: "Wrong code." });
    await flushPromises();
    expect(q<HTMLButtonElement>("[data-testid=form-cancel]")?.getAttribute("aria-disabled")).toBe("true");
    expect(q("[data-testid=form-error]")?.getAttribute("role")).toBe("alert");
    expect(q("[data-testid=form-error]")?.textContent).toContain("Wrong code.");

    q<HTMLInputElement>("input[name=otp]")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
    await flushPromises();
    expect(w.emitted("submit")).toBeUndefined();

    esc();
    await flushPromises();
    expect(w.emitted("cancel")).toBeUndefined();
    expect(w.emitted("update:modelValue")).toBeUndefined();
  });

  it("translates through uiShellConfigKey", async () => {
    mountAttached(UiTotpReplaceDialog, {
      props: { modelValue: true, qrSvg: QR, secret: "SECRET" },
      global: { ...global, provide: { [uiShellConfigKey as symbol]: { text: SHELL_TEXT_UK } } },
    });
    await nextTick();
    await flushPromises();
    const dialog = q("[role=dialog]");
    expect(dialog?.textContent).toContain(SHELL_TEXT_UK.totpReplaceTitle);
    expect(dialog?.textContent).toContain(SHELL_TEXT_UK.totpReplaceIntro);
    expect(q("[data-testid=form-submit]")?.textContent).toContain(SHELL_TEXT_UK.totpReplaceConfirm);
  });
});
