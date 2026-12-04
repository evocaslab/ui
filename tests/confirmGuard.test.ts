// `UiConfirmDialog` `guard`: vetoes every cancel path (B-261130-confirm-dialog-close-guard).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { defineComponent, h, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { UiConfirmDialog } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);
beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

const global = { plugins: [vuetify()] };
const esc = (): boolean => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
const q = <T extends HTMLElement>(selector: string): T | null => document.body.querySelector<T>(selector);

function host(guard: (() => boolean | Promise<boolean>) | undefined) {
  const open = ref(true);
  const events = { confirm: 0, cancel: 0 };
  mountAttached(
    defineComponent({
      setup: () => () =>
        h(UiConfirmDialog, {
          modelValue: open.value,
          "onUpdate:modelValue": (value: boolean) => {
            open.value = value;
          },
          title: "Leave?",
          guard,
          onConfirm: () => (events.confirm += 1),
          onCancel: () => (events.cancel += 1),
        }),
    }),
    { global },
  );
  return { open, events };
}

describe("UiConfirmDialog guard", () => {
  it("keeps the dialog open on Cancel, Esc and a click outside when the guard returns false", async () => {
    let calls = 0;
    const { open, events } = host(() => {
      calls += 1;
      return false;
    });
    await flushPromises();
    q("[data-testid=confirm-cancel]")?.click();
    await flushPromises();
    esc();
    await flushPromises();
    q(".v-overlay__scrim")?.click();
    await flushPromises();
    expect(calls).toBeGreaterThanOrEqual(2);
    expect(open.value).toBe(true);
    expect(events.cancel).toBe(0);
    expect(q("[data-testid=confirm-dialog]")).not.toBeNull();
  });

  it("closes when an async guard resolves to true, and does not ask again while it is pending", async () => {
    let release: (value: boolean) => void = () => undefined;
    let calls = 0;
    const { open, events } = host(
      () =>
        new Promise<boolean>((resolve) => {
          calls += 1;
          release = resolve;
        }),
    );
    await flushPromises();
    esc();
    await flushPromises();
    esc();
    q("[data-testid=confirm-cancel]")?.click();
    await flushPromises();
    expect(calls).toBe(1);
    expect(open.value).toBe(true);
    release(true);
    await flushPromises();
    expect(open.value).toBe(false);
    expect(events.cancel).toBe(1);
  });

  it("asks again after a guard that said no", async () => {
    let calls = 0;
    host(() => {
      calls += 1;
      return Promise.resolve(false);
    });
    await flushPromises();
    q("[data-testid=confirm-cancel]")?.click();
    await flushPromises();
    q("[data-testid=confirm-cancel]")?.click();
    await flushPromises();
    expect(calls).toBe(2);
  });

  it("without a guard Cancel closes as before", async () => {
    const { open, events } = host(undefined);
    await flushPromises();
    q("[data-testid=confirm-cancel]")?.click();
    await flushPromises();
    expect(open.value).toBe(false);
    expect(events.cancel).toBe(1);
  });

  it("does not guard Confirm", async () => {
    let calls = 0;
    const { open, events } = host(() => {
      calls += 1;
      return false;
    });
    await flushPromises();
    q("[data-testid=confirm-ok]")?.click();
    await flushPromises();
    expect(calls).toBe(0);
    expect(events.confirm).toBe(1);
    expect(open.value).toBe(false);
  });

  it("passes axe while open with a guard", async () => {
    host(() => false);
    await flushPromises();
    expect(await axe.run(document.body, { ...axeOptions, ...dialogAxeContext })).toHaveProperty("violations", []);
  });
});
