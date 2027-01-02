// UiTemplateField: inserting by mouse and keyboard, the live preview, and mistakes in words.
import axe from "axe-core";
import { computed, defineComponent, h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TEMPLATE_FIELD_TEXT_UK, UiTemplateField } from "../src";
import { check, insertionFor, render } from "../src/template";
import type { TemplateFieldInfo } from "../src/template";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const data = { customer: "Ada", note: "", items: [{ name: "Tea" }, { name: "Coffee" }] };
const fields: TemplateFieldInfo[] = [
  { name: "customer", title: "Customer", value: "Ada" },
  { name: "note", title: "Note", value: "" },
  { name: "items[].name", title: "Item" },
];

/** The field as an app wires it: its own check and rendering. */
function host(start: string, extra: Record<string, unknown> = {}) {
  const template = ref(start);
  const result = computed(() => check(template.value, fields));
  const preview = computed(() => {
    const made = render(template.value, data);
    return "text" in made ? made.text : undefined;
  });
  const Host = defineComponent(() => () =>
    h(UiTemplateField, {
      label: "Message",
      fields,
      modelValue: template.value,
      "onUpdate:modelValue": (value: string) => (template.value = value),
      result: result.value,
      preview: preview.value,
      insertion: insertionFor,
      ...extra,
    }),
  );
  const wrapper = mountAttached(Host);
  const area = wrapper.get("textarea").element;
  return { wrapper, template, area };
}

type Made = ReturnType<typeof host>;
const button = ({ wrapper }: Made, name: string) => wrapper.get(`[data-field="${name}"]`);
const preview = ({ wrapper }: Made) => wrapper.get("pre").element.textContent;

function cursor({ area }: Made, start: number, end = start): void {
  area.focus();
  area.setSelectionRange(start, end);
}

describe("inserting a placeholder", () => {
  it("puts it at the cursor with a click, and leaves the cursor behind it", async () => {
    const made = host("Hi , welcome");
    cursor(made, 3);
    await button(made, "customer").trigger("click");
    await nextTick();
    expect(made.template.value).toBe("Hi {{ customer }}, welcome");
    expect(document.activeElement).toBe(made.area);
    expect(made.area.selectionStart).toBe("Hi {{ customer }}".length);
    expect(preview(made)).toBe("Hi Ada, welcome");
  });

  it("replaces the selected text", async () => {
    const made = host("Hi NAME!");
    cursor(made, 3, 7);
    await button(made, "customer").trigger("click");
    expect(made.template.value).toBe("Hi {{ customer }}!");
  });

  it("is a native button, so that Enter and Space press it", () => {
    const made = host("");
    const element = button(made, "customer").element;
    expect(element.tagName).toBe("BUTTON");
    expect(element.getAttribute("type")).toBe("button");
    expect(element.getAttribute("tabindex")).toBeNull();
  });

  it("inserts the first match with Enter in the search", async () => {
    const made = host("");
    const search = made.wrapper.get('input[type="search"]');
    await search.setValue("note");
    expect(made.wrapper.findAll("[data-field]")).toHaveLength(1);
    await search.trigger("keydown", { key: "Enter" });
    expect(made.template.value).toBe("{{ note }}");
  });

  it("says when no placeholder matches", async () => {
    const made = host("x");
    const search = made.wrapper.get('input[type="search"]');
    await search.setValue("zzz");
    await search.trigger("keydown", { key: "Enter" });
    expect(made.wrapper.text()).toContain("No placeholder matches.");
    expect(made.template.value).toBe("x");
  });

  it("inserts nothing on the Enter that ends a word of an input method", async () => {
    const made = host("");
    const search = made.wrapper.get('input[type="search"]');
    await search.setValue("note");
    await search.trigger("keydown", { key: "Enter", isComposing: true });
    expect(made.template.value).toBe("");
  });

  it("brings the loop of a list's item with it", async () => {
    const made = host("");
    await button(made, "items[].name").trigger("click");
    expect(made.template.value).toBe("{% for item in items %}\n{{ item.name }}\n{% endfor %}\n");
    expect(preview(made)).toBe("Tea\nCoffee\n");
  });

  it("writes the plain name when the app gives no insertion", async () => {
    const made = host("", { insertion: undefined });
    await button(made, "items[].name").trigger("click");
    expect(made.template.value).toBe("{{ items[].name }}");
  });

  it("uses the browser's own insert where there is one, which keeps undo", async () => {
    const insert = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", { configurable: true, value: insert });
    const made = host("");
    await button(made, "customer").trigger("click");
    expect(insert).toHaveBeenCalledWith("insertText", false, "{{ customer }}");
    Reflect.deleteProperty(document, "execCommand");
  });
});

describe("as a field of a form", () => {
  it.each(["disabled", "readonly"])("gives its attributes to the text area; %s inserts nothing", async (lock) => {
    const made = host("Hi", { name: "body", class: "mine", [lock]: true });
    expect(made.area.name).toBe("body");
    expect(made.area.hasAttribute(lock)).toBe(true);
    expect(made.wrapper.get(".ui-template").classes()).toContain("mine");
    expect(button(made, "customer").attributes("disabled")).toBeDefined();
    await made.wrapper.get("input[type=search]").trigger("keydown", { key: "Enter" });
    expect(made.template.value).toBe("Hi");
  });
});

describe("the preview and the mistakes", () => {
  it("follows the template as it is typed", async () => {
    const made = host("A {{ customer }}");
    expect(preview(made)).toBe("A Ada");
    await made.wrapper.get("textarea").setValue("B {{ customer }}");
    expect(preview(made)).toBe("B Ada");
  });

  it("keeps the last good result, marked as old, while there is a mistake", async () => {
    const made = host("Hello {{ customer }}");
    await made.wrapper.get("textarea").setValue("Hello {{ customer }} {% if %}");
    expect(preview(made)).toBe("Hello Ada");
    expect(made.wrapper.text()).toContain("this is the last result without one");
    await made.wrapper.get("textarea").setValue("Bye");
    expect(preview(made)).toBe("Bye");
    expect(made.wrapper.text()).not.toContain("this is the last result without one");
  });

  it("says there is no preview when there never was a good one", () => {
    const made = host("{{ customer");
    expect(made.wrapper.find("pre").exists()).toBe(false);
    expect(made.wrapper.text()).toContain("No preview yet.");
  });

  it("names an unknown placeholder in words and moves the cursor to it", async () => {
    const made = host("Hi\n{{ custmer }}");
    const problem = made.wrapper.get(".ui-template__problem");
    expect(problem.text()).toBe("Line 2, column 4: Unknown placeholder “custmer”. Did you mean “customer”?");
    expect(made.area.getAttribute("aria-invalid")).toBe("true");
    const list = made.wrapper.get(".ui-template__problems");
    expect(made.area.getAttribute("aria-describedby")).toBe(list.attributes("id"));
    await problem.trigger("click");
    expect(document.activeElement).toBe(made.area);
    expect(made.area.selectionStart).toBe(6);
  });

  it("names one without a near match, and every kind of mistake", () => {
    const made = host("{{ zzzzzzzz }} {{ a | shout }}");
    const said = made.wrapper.findAll(".ui-template__problem").map((item) => item.text());
    expect(said).toEqual(["Line 1, column 4: Unknown placeholder “zzzzzzzz”.", "Line 1, column 23: Unknown filter “shout”."]);
    expect(made.wrapper.get('[role="status"]').text()).toBe("Mistakes in the template: 2");
  });

  it("takes the words of another language", () => {
    const made = host("{{ custmer }}", { text: TEMPLATE_FIELD_TEXT_UK });
    expect(made.wrapper.get(".ui-template__problem").text()).toContain("Невідома підстановка «custmer»");
  });

  it("shows which placeholders are used and which are empty now", () => {
    const made = host("{{ customer }} {{ note }}");
    expect(button(made, "customer").text()).toContain("used");
    expect(button(made, "customer").text()).toContain("Ada");
    expect(button(made, "note").text()).toContain("no value now");
    expect(button(made, "items[].name").text()).not.toContain("used");
  });

  it("has no accessibility finding, with and without mistakes", async () => {
    for (const start of ["{{ customer }}", "{{ custmer }} {% if %}"]) {
      const made = host(start, { hint: "A template" });
      expect((await axe.run(made.wrapper.element as Element, axeOptions)).violations).toEqual([]);
      cleanup();
    }
  });
});
