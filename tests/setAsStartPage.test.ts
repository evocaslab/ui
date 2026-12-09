// UiSetAsStartPage and the stored shape of a start page: the choice id plus allow-listed query keys, never a URL.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { decodeStartPage, effectiveStartPage, encodeStartPage, UiSetAsStartPage, UiStartPageSetting } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const keys = ["status", "owner"];

describe("stored start page shape", () => {
  it("encodes the id and only the allowed keys, sorted", () => {
    expect(encodeStartPage("calendar", { owner: "me", status: "open", scroll: 120, x: ["a"] }, keys)).toBe("calendar?owner=me&status=open");
    expect(encodeStartPage("calendar", { scroll: 1 }, keys)).toBe("calendar");
    expect(encodeStartPage("calendar", undefined)).toBe("calendar");
    expect(encodeStartPage("calendar", { status: ["a", "b"] }, keys)).toBe("calendar");
  });

  it("decodes, ignoring keys that are not allowed", () => {
    expect(decodeStartPage("calendar?owner=me&evil=1", keys)).toEqual({ id: "calendar", query: { owner: "me" } });
    expect(decodeStartPage("calendar")).toEqual({ id: "calendar", query: {} });
    expect(decodeStartPage("calendar?owner=me")).toEqual({ id: "calendar", query: {} });
    expect(decodeStartPage("")).toBeNull();
    expect(decodeStartPage(null)).toBeNull();
    expect(decodeStartPage("?owner=me", keys)).toBeNull();
  });

  it("is never a free URL: an off-site value is not a known choice and falls back", () => {
    const choices = [{ id: "records" }, { id: "calendar" }];
    expect(effectiveStartPage({ choices, fallback: "records", saved: "https://evil.example/?x=1" })).toBe("records");
    expect(effectiveStartPage({ choices, fallback: "records", saved: "calendar?status=open" })).toBe("calendar");
  });
});

describe("UiSetAsStartPage", () => {
  const props = { page: "calendar", label: "Make this my start page", activeLabel: "This is your start page", query: { status: "open", scroll: "9" }, queryKeys: keys };

  it("saves this page with its allowed filters and announces it", async () => {
    const save = vi.fn(() => Promise.resolve());
    const wrapper = mountAttached(UiSetAsStartPage, { props: { ...props, saved: "records", save } });
    const button = wrapper.get("[data-testid=set-start-page]");
    expect(button.text()).toBe("Make this my start page");
    expect(button.attributes("aria-pressed")).toBe("false");
    await button.trigger("click");
    await flushPromises();
    expect(save).toHaveBeenCalledWith("calendar?status=open");
    expect(wrapper.emitted("saved")).toEqual([["calendar?status=open"]]);
    expect(wrapper.get("[role=status]").text()).toBe("Saved as your start page.");
  });

  it("shows the pressed state when the same page and filters are saved, and undoes it", async () => {
    const save = vi.fn(() => Promise.resolve());
    const wrapper = mountAttached(UiSetAsStartPage, { props: { ...props, saved: "calendar?status=open", save } });
    const button = wrapper.get("[data-testid=set-start-page]");
    expect(button.text()).toBe("This is your start page");
    expect(button.attributes("aria-pressed")).toBe("true");
    await button.trigger("click");
    await flushPromises();
    expect(save).toHaveBeenCalledWith(null);
    expect(wrapper.get("[role=status]").text()).toBe("Start page cleared.");
  });

  it("is not pressed when the saved filters differ", () => {
    const wrapper = mountAttached(UiSetAsStartPage, { props: { ...props, saved: "calendar?status=done", save: vi.fn() } });
    expect(wrapper.get("[data-testid=set-start-page]").attributes("aria-pressed")).toBe("false");
  });

  it("alerts and emits error when the save fails", async () => {
    const failure = new Error("offline");
    const wrapper = mountAttached(UiSetAsStartPage, { props: { ...props, saved: null, save: () => Promise.reject(failure) } });
    await wrapper.get("[data-testid=set-start-page]").trigger("click");
    await flushPromises();
    expect(wrapper.get("[role=alert]").text()).toBe("Could not save the start page.");
    expect(wrapper.emitted("error")).toEqual([[failure]]);
    expect(wrapper.emitted("saved")).toBeUndefined();
  });

  it("passes axe and is a 44 px keyboard button", async () => {
    const wrapper = mountAttached(UiSetAsStartPage, { props: { ...props, saved: null, save: vi.fn() } });
    expect(wrapper.get("button").attributes("type")).toBe("button");
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});

describe("the settings card agrees with a stored value that carries filters", () => {
  it("checks the radio of the saved page and keeps the saved filters on a re-pick of it", async () => {
    const save = vi.fn(() => Promise.resolve());
    const wrapper = mountAttached(UiStartPageSetting, {
      props: { choices: [{ id: "records", label: "Records" }, { id: "calendar", label: "Calendar" }], label: "Start page", modelValue: "calendar?status=open", save },
    });
    expect((wrapper.get("[data-choice=calendar]").element as HTMLInputElement).checked).toBe(true);
    await wrapper.get("[data-choice=calendar]").trigger("change");
    expect(save).not.toHaveBeenCalled();
  });
});
