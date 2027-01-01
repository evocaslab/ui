import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, reactive } from "vue";

import { UiComboboxField } from "../src";
import type { UiComboboxSearch, UiSelectOption } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const options = [
  { value: "at", title: "Austria" },
  { value: "de", title: "Germany" },
  { value: "is", title: "Iceland", disabled: true },
  { value: "ua", title: "Ukraine" },
];

function field(props: Record<string, unknown> = {}) {
  const w = mountAttached(UiComboboxField, { props: { label: "Country", options, ...props } });
  const input = w.get("input[role=combobox]");
  const element = input.element as HTMLInputElement;
  const titles = () => w.findAll("[role=option]").map((option) => option.text());
  const picked = () => w.emitted("update:modelValue")?.at(-1);
  return { w, input, element, titles, picked };
}

describe("UiComboboxField", () => {
  it("is a labelled combobox that shows the chosen title and filters as you type", async () => {
    const { w, input, element, titles } = field({ modelValue: "de" });
    expect(w.get("label").attributes("for")).toBe(element.id);
    expect(element.value).toBe("Germany");
    expect(input.attributes("aria-expanded")).toBe("false");
    await input.trigger("click");
    expect(titles()).toEqual(["Austria", "Germany", "Iceland", "Ukraine"]);
    expect(w.get("[role=listbox]").element.id).toBe(input.attributes("aria-controls"));
    await input.setValue("an");
    expect(titles()).toEqual(["Germany", "Iceland"]);
    expect(w.get("[role=status]").text()).toBe("2 choices");
    await input.setValue("zz");
    expect(titles()).toEqual([]);
    expect(w.get("[role=status]").text()).toBe("No matches.");
  });

  it("moves with the arrows past a disabled option and takes with Enter, the focus staying in the input", async () => {
    const { w, input, element, picked } = field();
    element.focus();
    await input.trigger("keydown", { key: "ArrowDown" });
    const active = () => w.get("[role=option][aria-selected=true]").text();
    expect(active()).toBe("Austria");
    expect(input.attributes("aria-activedescendant")).toBe(w.get("[role=option][aria-selected=true]").element.id);
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "ArrowDown" });
    expect(active()).toBe("Ukraine");
    await input.trigger("keydown", { key: "Enter" });
    expect(picked()).toEqual(["ua"]);
    expect(element.value).toBe("Ukraine");
    expect(input.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(element);
  });

  it("opens without marking with Alt+Down, and takes a click", async () => {
    const { w, input, picked } = field();
    await input.trigger("keydown", { key: "ArrowDown", altKey: true });
    expect(input.attributes("aria-expanded")).toBe("true");
    expect(w.find("[role=option][aria-selected=true]").exists()).toBe(false);
    await w.findAll("[role=option]")[2]?.trigger("click");
    expect(picked()).toBeUndefined();
    await w.findAll("[role=option]")[1]?.trigger("click");
    expect(picked()).toEqual(["de"]);
  });

  it("closes on Escape first and clears on the second", async () => {
    const { input, element, picked } = field({ modelValue: "de" });
    await input.setValue("uk");
    await input.trigger("keydown", { key: "Escape" });
    expect(element.value).toBe("Germany");
    expect(picked()).toBeUndefined();
    await input.trigger("keydown", { key: "Escape" });
    expect(picked()).toEqual([""]);
    expect(element.value).toBe("");
  });

  it("keeps only options when the field is left", async () => {
    const typed = async (value: string) => {
      const made = field({ modelValue: "de" });
      await made.input.setValue(value);
      await made.input.trigger("focusout");
      await nextTick();
      return made;
    };
    expect((await typed("ukraine")).picked()).toEqual(["ua"]);
    expect((await typed("")).picked()).toEqual([""]);
    for (const value of ["Ukr", "Iceland"]) {
      const left = await typed(value);
      expect(left.picked()).toBeUndefined();
      expect(left.element.value).toBe("Germany");
      expect(left.input.attributes("aria-expanded")).toBe("false");
    }
  });

  it("does not open when readonly or disabled, and posts its value under name", async () => {
    for (const lock of [{ readonly: true }, { disabled: true }]) {
      const { input } = field({ ...lock, modelValue: "de" });
      await input.trigger("click");
      await input.trigger("keydown", { key: "ArrowDown" });
      expect(input.attributes("aria-expanded")).toBe("false");
    }
    const { w } = field({ name: "country", modelValue: "de" });
    const hidden = w.get("input[type=hidden]").element as HTMLInputElement;
    expect([hidden.name, hidden.value]).toEqual(["country", "de"]);
  });

  it("blocks form submission while required and empty", async () => {
    const { w, input, element } = field({ required: true, name: "country" });
    const root = w.element as HTMLElement;
    const form = document.createElement("form");
    root.before(form);
    form.append(root);
    expect(form.checkValidity()).toBe(false);
    await input.trigger("click");
    await w.findAll("[role=option]")[1]?.trigger("click");
    expect(element.value).toBe("Germany");
    expect(form.checkValidity()).toBe(true);
    form.before(root);
    form.remove();
  });

  it("does not post a value that is not in the options", async () => {
    const list = reactive([...options]);
    const { w, element } = field({ options: list, required: true, name: "country", modelValue: "de" });
    const hidden = w.get("input[type=hidden]").element as HTMLInputElement;
    const removed = list.splice(1, 1);
    await nextTick();
    expect([element.value, hidden.value]).toEqual(["", ""]);
    expect(element.validity.valueMissing).toBe(true);
    list.push(...removed);
    await nextTick();
    expect(hidden.value).toBe("de");
  });

  it("shows the rule's message when leaving the emptied field is what clears the choice", async () => {
    const rules = [(value: string) => value !== "" || "Pick a country."];
    const { w, input, picked } = field({ modelValue: "de", rules, validateOn: "blur" });
    await input.setValue("");
    await input.trigger("focusout");
    await flushPromises();
    expect(picked()).toEqual([""]);
    expect(w.text()).toContain("Pick a country.");
  });

  it("drops typed text and closes the list on a form reset, also with nothing chosen", async () => {
    let reset: () => Promise<void> = () => Promise.resolve();
    const form = {
      register: (item: { reset: () => Promise<void> }) => {
        reset = item.reset;
      },
      unregister: () => undefined,
      update: () => undefined,
    };
    const w = mountAttached(UiComboboxField, {
      props: { label: "Country", options, rules: [true] },
      global: { provide: { [Symbol.for("vuetify:form")]: form } },
    });
    const input = w.get<HTMLInputElement>("input[role=combobox]");
    await input.setValue("Ger");
    await reset();
    await nextTick();
    expect(input.element.value).toBe("");
    expect(input.attributes("aria-expanded")).toBe("false");
  });

  it("leaves the Enter that ends an input method composition to the input method", async () => {
    const { input, picked } = field();
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "Enter", isComposing: true });
    expect(picked()).toBeUndefined();
    expect(input.attributes("aria-expanded")).toBe("true");
  });

  it("describes the hint and error on the input and passes axe, closed and open", async () => {
    const { w, input } = field({ hint: "Where to send it.", error: "Pick a country.", required: true });
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(input.attributes("aria-required")).toBe("true");
    expect(input.attributes("aria-describedby")?.split(" ")).toHaveLength(2);
    expect((await runAxe(w.element)).violations).toEqual([]);
    await input.trigger("click");
    expect((await runAxe(w.element)).violations).toEqual([]);
  });
});

describe("UiComboboxField clearable", () => {
  const button = (w: ReturnType<typeof field>["w"]) => w.find<HTMLButtonElement>("[data-testid=field-clear]");

  it("clears the choice with a named button and gives the focus back to the input", async () => {
    const { w, element, picked } = field({ clearable: true, modelValue: "de" });
    expect(button(w).attributes("aria-label")).toBe("Clear Country");
    expect(button(w).attributes("type")).toBe("button");
    expect((await runAxe(w.element)).violations).toEqual([]);
    button(w).element.focus();
    await button(w).trigger("click");
    expect(picked()).toEqual([""]);
    expect(element.value).toBe("");
    expect(document.activeElement).toBe(element);
    expect(button(w).exists()).toBe(false);
  });

  it("drops text that is not a choice yet and closes the list", async () => {
    const { w, input, element } = field({ clearable: true });
    await input.setValue("zz");
    await button(w).trigger("click");
    expect(element.value).toBe("");
    expect(input.attributes("aria-expanded")).toBe("false");
  });

  it("has no button by default, when empty, readonly or disabled", () => {
    for (const props of [{ modelValue: "de" }, { clearable: true }, { clearable: true, modelValue: "de", readonly: true }, { clearable: true, modelValue: "de", disabled: true }])
      expect(button(field(props).w).exists()).toBe(false);
  });
});

describe("UiComboboxField search", () => {
  interface Call {
    query: string;
    signal: AbortSignal;
    answer: (found: UiSelectOption[]) => Promise<void>;
    fail: () => Promise<void>;
  }

  /** A field over a search the test answers by hand. */
  function remote(props: Record<string, unknown> = {}) {
    const calls: Call[] = [];
    const search: UiComboboxSearch = async (query, signal) =>
      new Promise((done, failed) => {
        calls.push({
          query,
          signal,
          answer: async (found) => {
            done(found);
            await flushPromises();
          },
          fail: async () => {
            failed(new Error("offline"));
            await flushPromises();
          },
        });
      });
    const made = field({ options: [], search, ...props });
    const call = (at: number): Call => {
      const one = calls.at(at);
      if (one === undefined) throw new Error(`no search call ${String(at)}`);
      return one;
    };
    const status = () => made.w.get("[role=status]").text();
    return { ...made, calls, call, status };
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks at once on opening and after a pause in typing, and shows the results as they come", async () => {
    const { w, input, titles, picked, calls, call, status } = remote();
    await input.trigger("click");
    expect(calls.map((one) => one.query)).toEqual([""]);
    expect(status()).toBe("Searching…");
    expect(w.get("[role=listbox]").attributes("aria-busy")).toBe("true");
    await call(0).answer([{ value: "at", title: "Austria" }]);
    expect(titles()).toEqual(["Austria"]);
    expect(w.get("[role=listbox]").attributes("aria-busy")).toBeUndefined();
    expect(input.attributes("aria-activedescendant")).toBeUndefined();

    await input.setValue("u");
    await input.setValue("uk");
    await vi.advanceTimersByTimeAsync(249);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.map((one) => one.query)).toEqual(["", "uk"]);
    // Not filtered again: a server may match on more than the title.
    await call(1).answer([
      { value: "is", title: "Iceland", disabled: true },
      { value: "gb", title: "Great Britain" },
    ]);
    expect(titles()).toEqual(["Iceland", "Great Britain"]);
    expect(status()).toBe("2 choices");
    expect(w.get("[role=option][aria-selected=true]").text()).toBe("Great Britain");
    await input.trigger("keydown", { key: "Enter" });
    expect(picked()).toEqual(["gb"]);
  });

  it("drops an answer that a newer search has overtaken, and aborts on close", async () => {
    const { input, titles, call } = remote({ searchDelay: 0 });
    await input.setValue("a");
    await input.setValue("au");
    await vi.advanceTimersByTimeAsync(0);
    expect(call(0).signal.aborted).toBe(true);
    await call(1).answer([{ value: "at", title: "Austria" }]);
    await call(0).answer([{ value: "de", title: "Germany" }]);
    expect(titles()).toEqual(["Austria"]);
    await input.setValue("aus");
    await vi.advanceTimersByTimeAsync(0);
    await input.trigger("keydown", { key: "Escape" });
    expect(call(-1).signal.aborted).toBe(true);
  });

  it("keeps the title and the posted value of the taken option when later results lack it", async () => {
    const { w, input, element, call } = remote({ name: "country" });
    await input.trigger("click");
    await call(0).answer([{ value: "ua", title: "Ukraine" }]);
    await w.get("[role=option]").trigger("click");
    await input.trigger("click");
    await call(1).answer([{ value: "at", title: "Austria" }]);
    expect(element.value).toBe("Ukraine");
    expect(w.get<HTMLInputElement>("input[type=hidden]").element.value).toBe("ua");
  });

  it("shows the title of a model set from outside through options", () => {
    expect(remote({ modelValue: "de", options }).element.value).toBe("Germany");
  });

  it("takes a fully typed title from the results when the field is left", async () => {
    const { input, picked, call } = remote();
    await input.setValue("ukraine");
    await call(0).answer([{ value: "ua", title: "Ukraine" }]);
    await input.trigger("focusout");
    expect(picked()).toEqual(["ua"]);
  });

  it("does not bring back a cleared choice that the search no longer offers", async () => {
    const { w, input, element, picked, call } = remote({ clearable: true });
    await input.trigger("click");
    await call(0).answer([{ value: "ua", title: "Ukraine" }]);
    await w.get("[role=option]").trigger("click");
    await w.get("[data-testid=field-clear]").trigger("click");
    await input.setValue("ukraine");
    await call(1).answer([{ value: "ua", title: "Ukraine", disabled: true }]);
    await input.trigger("focusout");
    expect(picked()).toEqual([""]);
    expect(element.value).toBe("");
  });

  it("says when nothing is found, with the list passing axe", async () => {
    const { w, input, status, call } = remote();
    await input.trigger("click");
    await call(0).answer([]);
    expect(status()).toBe("No matches.");
    vi.useRealTimers();
    expect((await runAxe(w.element)).violations).toEqual([]);
  });

  it("offers a retry after a failure: a button that returns the focus, and Enter", async () => {
    const { w, input, element, titles, status, calls, call } = remote();
    const again = () => w.find<HTMLButtonElement>(".ui-combobox__retry");
    element.focus();
    await input.setValue("uk");
    await call(0).fail();
    expect(status()).toBe("The search did not work.");
    expect(again().text()).toBe("Try again");
    again().element.focus();
    await again().trigger("click");
    expect(document.activeElement).toBe(element);
    expect(calls.map((one) => one.query)).toEqual(["uk", "uk"]);
    await call(1).fail();
    await input.trigger("keydown", { key: "Enter" });
    await call(2).answer([{ value: "ua", title: "Ukraine" }]);
    expect(titles()).toEqual(["Ukraine"]);
    expect(again().exists()).toBe(false);
  });

  it("closes on Escape from the retry button, the focus back in the input", async () => {
    const { w, input, element, call } = remote();
    element.focus();
    await input.trigger("click");
    await call(0).fail();
    const again = w.get<HTMLButtonElement>(".ui-combobox__retry");
    again.element.focus();
    await again.trigger("keydown", { key: "Escape" });
    expect(input.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(element);
  });
});
