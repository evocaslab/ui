// UiAddressSearch: the combobox over an app's async search, by keyboard, with its loading, empty and error states.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UiAddressSearch } from "../src";
import type { UiAddressResult } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const PLACES: UiAddressResult[] = [
  { id: "1", label: "Main Street 1", detail: "Springfield" },
  { id: "2", label: "Main Street 2" },
];
type Search = (query: string, signal: AbortSignal) => Promise<readonly UiAddressResult[]>;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function mountSearch(search: Search, options: { slots?: Record<string, string> } = {}) {
  const wrapper = mountAttached(UiAddressSearch, { props: { label: "Address", search }, ...options });
  return { wrapper, input: wrapper.find("input") };
}

async function wait(): Promise<void> {
  await vi.advanceTimersByTimeAsync(400);
  await flushPromises();
}

const found = vi.fn<Search>(() => Promise.resolve(PLACES));
const said = (wrapper: ReturnType<typeof mountSearch>["wrapper"]): string => wrapper.find("[role=status]").text();

describe("UiAddressSearch", () => {
  beforeEach(() => found.mockClear());

  it("waits for three characters and a pause, then asks once with the trimmed query", async () => {
    const { input } = mountSearch(found);
    await input.setValue("ma");
    await wait();
    expect(found).not.toHaveBeenCalled();
    await input.setValue("mai");
    await vi.advanceTimersByTimeAsync(100);
    await input.setValue("main ");
    await wait();
    expect(found).toHaveBeenCalledTimes(1);
    expect(found.mock.calls[0]?.[0]).toBe("main");
  });

  it("searches for the text just typed when the app binds v-model", async () => {
    // The parent has not rendered yet when the input event is handled, so the bound prop still holds the old text.
    const typed: string[] = [];
    const wrapper = mountAttached(UiAddressSearch, {
      props: { label: "Address", search: found, modelValue: "", "onUpdate:modelValue": (value: string) => typed.push(value) },
    });
    await wrapper.find("input").setValue("main");
    await wait();
    expect(typed).toEqual(["main"]);
    expect(found.mock.calls[0]?.[0]).toBe("main");
  });

  it("selects a result by keyboard and hands back the whole result", async () => {
    const { wrapper, input } = mountSearch(found);
    await input.setValue("main");
    await wait();
    expect(input.attributes("aria-expanded")).toBe("true");
    expect(said(wrapper)).toBe("2 results");
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    const first = wrapper.find("[role=option]");
    expect(first.attributes("aria-selected")).toBe("true");
    expect(input.attributes("aria-activedescendant")).toBe(first.attributes("id"));
    await input.trigger("keydown", { key: "ArrowUp" });
    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("select")).toEqual([[PLACES[1]]]);
    expect(input.element.value).toBe("Main Street 2");
    expect(input.attributes("aria-expanded")).toBe("false");
    expect(input.attributes("aria-activedescendant")).toBeUndefined();
  });

  it("selects by click, closes with Escape and then clears", async () => {
    const { wrapper, input } = mountSearch(found);
    await input.setValue("main");
    await wait();
    await input.trigger("keydown", { key: "Escape" });
    expect(input.attributes("aria-expanded")).toBe("false");
    expect(input.element.value).toBe("main");
    await input.trigger("keydown", { key: "ArrowDown" });
    expect(input.attributes("aria-expanded")).toBe("true");
    await wrapper.findAll("[role=option]")[0]?.trigger("click");
    expect(wrapper.emitted("select")).toEqual([[PLACES[0]]]);
    await input.trigger("keydown", { key: "Escape" });
    expect(input.element.value).toBe("");
  });

  it("says that it is searching and that nothing was found", async () => {
    let answer: (results: UiAddressResult[]) => void = () => {};
    const { wrapper, input } = mountSearch(() => new Promise((resolve) => (answer = resolve)));
    await input.setValue("nowhere");
    await wait();
    expect(said(wrapper)).toBe("Searching…");
    answer([]);
    await flushPromises();
    expect(said(wrapper)).toBe("Nothing found. Try other words.");
    expect(input.attributes("aria-expanded")).toBe("false");
  });

  it("says that the search failed and tries again with Enter or the button", async () => {
    const search = vi.fn<Search>(() => Promise.reject(new Error("offline")));
    const { wrapper, input } = mountSearch(search);
    await input.setValue("main");
    await wait();
    expect(said(wrapper)).toBe("The search did not work.");
    await input.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(search).toHaveBeenCalledTimes(2);
    search.mockImplementation(() => Promise.resolve(PLACES));
    await wrapper.find("button.ui-search__retry").trigger("click");
    await flushPromises();
    expect(said(wrapper)).toBe("2 results");
  });

  it("aborts an overtaken search and ignores its late answer", async () => {
    const answers: ((results: UiAddressResult[]) => void)[] = [];
    const signals: AbortSignal[] = [];
    const { wrapper, input } = mountSearch((_query, signal) => {
      signals.push(signal);
      return new Promise((resolve) => answers.push(resolve));
    });
    await input.setValue("old query");
    await wait();
    await input.setValue("new query");
    await wait();
    expect(signals[0]?.aborted).toBe(true);
    answers[1]?.([{ id: "n", label: "New" }]);
    await flushPromises();
    answers[0]?.([{ id: "o", label: "Old" }]);
    await flushPromises();
    expect(wrapper.findAll("[role=option]").map((option) => option.text())).toEqual(["New"]);
  });

  it("closes when focus leaves the field and shows the app's credit under the results", async () => {
    const { wrapper, input } = mountSearch(found, { slots: { credit: "Search by the test service" } });
    await input.setValue("main");
    await wait();
    expect(wrapper.find(".ui-search__credit").text()).toBe("Search by the test service");
    await input.trigger("focusout", { relatedTarget: null });
    expect(input.attributes("aria-expanded")).toBe("false");
    expect(wrapper.find(".ui-search__credit").exists()).toBe(false);
  });

  it("has no axe findings closed, open with a selection, and after a failure", async () => {
    const search = vi.fn<Search>(() => Promise.resolve(PLACES));
    const { wrapper, input } = mountSearch(search);
    const check = async (): Promise<void> => {
      vi.useRealTimers();
      expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
      vi.useFakeTimers();
    };
    await check();
    await input.setValue("main");
    await wait();
    await input.trigger("keydown", { key: "ArrowDown" });
    await check();
    search.mockImplementation(() => Promise.reject(new Error("offline")));
    await input.setValue("main street");
    await wait();
    await check();
  });
});
