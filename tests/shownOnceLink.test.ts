// NEVER RUN: written while the build machine was full. Run `vitest run tests/shownOnceLink.test.ts` before landing.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UiShownOnceLink } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

const props = { value: "https://app.example.com/invite/9f2c", label: "Invitation link", note: "Shown only now." };

function stubClipboard(write: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: write } });
}

afterEach(async () => {
  await settleAxe();
  cleanup();
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("UiShownOnceLink", () => {
  it("shows the value read-only, named by the label and described by the note", () => {
    const wrapper = mountAttached(UiShownOnceLink, { props });
    const input = wrapper.get("input");
    const element = input.element as HTMLInputElement;
    expect(element.value).toBe(props.value);
    expect(element.readOnly).toBe(true);
    expect(wrapper.get("label").text()).toBe(props.label);
    expect(wrapper.get(`[id="${input.attributes("aria-describedby") ?? ""}"]`).text()).toBe(props.note);
  });

  it("selects the whole value when the field takes the focus", () => {
    const wrapper = mountAttached(UiShownOnceLink, { props });
    const element = wrapper.get("input").element as HTMLInputElement;
    element.focus();
    expect([element.selectionStart, element.selectionEnd]).toEqual([0, props.value.length]);
  });

  it("copies the value and says so", async () => {
    const write = vi.fn(() => Promise.resolve());
    stubClipboard(write);
    const wrapper = mountAttached(UiShownOnceLink, { props });
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(write).toHaveBeenCalledWith(props.value);
    expect(wrapper.get("[role=status]").text()).toBe("Copied");
    expect(wrapper.emitted("copied")).toHaveLength(1);
  });

  it("reports a refused clipboard where it can be seen", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    const wrapper = mountAttached(UiShownOnceLink, { props });
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(wrapper.find(".ui-copy-error").exists()).toBe(true);
    expect(wrapper.emitted("failed")).toHaveLength(1);
  });

  it("has no axe violations", async () => {
    const wrapper = mountAttached(UiShownOnceLink, { props });
    expect((await runAxe(wrapper.element as HTMLElement)).violations).toEqual([]);
  });
});
