import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";

import { UiColorField, UiEntityFields, UiEntityMark, UiIconField, UiPageForm, UiTagsField } from "../src";
import type { EntityValues } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const icons = [
  { value: "star", name: "Star", path: "M1 1h2" },
  { value: "home", name: "Home", path: "M2 2h2" },
];
const values: EntityValues = { name: "bees", description: "", icon: "star", color: "#FFFF00" };

describe("UiIconField", () => {
  it("is a named radio group with no icon first, searchable by name, and passes axe", async () => {
    const w = mountAttached(UiIconField, { props: { icons, modelValue: "star" } });
    const radios = (): HTMLInputElement[] => w.findAll<HTMLInputElement>('input[type="radio"]').map((r) => r.element);
    expect(w.find("legend").text()).toBe("Icon");
    expect(radios().map((r) => r.value)).toEqual(["", "star", "home"]);
    expect(radios().map((r) => r.checked)).toEqual([false, true, false]);
    // One radio group: the browser's arrow keys move and choose inside it.
    expect(new Set(radios().map((r) => r.name)).size).toBe(1);
    expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(["Icons", "Emoji"]);
    await w.find('input[value="home"]').setValue(true);
    expect(w.emitted("update:modelValue")).toEqual([["home"]]);
    await w.find('input[type="search"]').setValue("ho");
    expect(radios().map((r) => r.value)).toEqual(["", "home"]);
    expect(w.find('[role="status"]').text()).toBe("Icons found: 1");
    await w.find('input[type="search"]').setValue("zz");
    expect(w.find('[role="status"]').text()).toBe("No icons match");
    expect((await runAxe(document.body)).violations).toEqual([]);
  });

  it("keeps the choice when readonly", async () => {
    const w = mountAttached(UiIconField, { props: { icons, modelValue: "star", readonly: true } });
    await w.find('input[value="home"]').trigger("click");
    expect(w.find<HTMLInputElement>('input[value="star"]').element.checked).toBe(true);
    expect(w.emitted("update:modelValue")).toBeUndefined();
  });

  it("does not submit the form with Enter in the search box", () => {
    const w = mountAttached(UiIconField, { props: { icons } });
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    w.find('input[type="search"]').element.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
  });
});

describe("UiIconField emoji", () => {
  it("offers emoji tiles and a box, stores `emoji:…` and passes axe", async () => {
    const w = mountAttached(UiIconField, { props: { icons, modelValue: "emoji:🐝" } });
    expect(w.find('[role="tab"][aria-selected="true"]').text()).toBe("Emoji");
    expect(w.find<HTMLInputElement>('input[value="emoji:🐝"]').element.checked).toBe(true);
    await w.find('input[value="emoji:🌱"]').setValue(true);
    await w.find("input.ui-field__input").setValue("🇺🇦");
    expect(w.emitted("update:modelValue")).toEqual([["emoji:🌱"], ["emoji:🇺🇦"]]);
    expect((await runAxe(document.body)).violations).toEqual([]);
    await w.find('[role="tab"][aria-selected="true"]').trigger("keydown", { key: "ArrowLeft" });
    expect(w.find('input[type="search"]').exists()).toBe(true);
  });

  it("offers only emoji without an app list", () => {
    const w = mountAttached(UiIconField, { props: { icons: [] } });
    expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(["Emoji"]);
    expect(w.find('input[value="emoji:🐝"]').exists()).toBe(true);
  });

  it("blocks the submit while the box holds something that is not one emoji", async () => {
    let saves = 0;
    const invalid: boolean[] = [];
    const Host = defineComponent(() => {
      const submit = (event: Event): void => {
        event.preventDefault();
        saves += 1;
      };
      return () => h("form", { novalidate: true, onSubmit: submit }, [h(UiEntityFields, { modelValue: { ...values, icon: "emoji:⭐" }, fields: ["icon"], "onUpdate:invalid": (v: boolean) => invalid.push(v) })]);
    });
    const w = mountAttached(Host);
    const box = w.find("input.ui-field__input");
    await box.setValue("ab");
    await w.find("form").trigger("submit");
    expect(w.find(".ui-field__error").text()).toBe("Enter one emoji.");
    expect(saves).toBe(0);
    await box.setValue("🐝🐝");
    await w.find("form").trigger("submit");
    expect(saves).toBe(0);
    await box.setValue("👩‍🌾");
    await w.find("form").trigger("submit");
    expect(saves).toBe(1);
    expect(invalid).toEqual([true, false]);
  });
});

describe("UiEntityMark", () => {
  it("shows the icon or the first letter, in ink that reads on the colour", () => {
    const icon = mountAttached(UiEntityMark, { props: { path: "M1 1h2", color: "#FFFF00" } });
    expect(icon.find("path").attributes("d")).toBe("M1 1h2");
    expect(icon.attributes("style")).toContain("color: rgb(0, 0, 0)");
    expect(icon.attributes("aria-hidden")).toBe("true");
    const letter = mountAttached(UiEntityMark, { props: { name: " bees", color: "#102040", label: "Bees" } });
    expect(letter.text()).toBe("B");
    expect(letter.attributes("style")).toContain("color: rgb(255, 255, 255)");
    expect(letter.attributes("role")).toBe("img");
    expect(mountAttached(UiEntityMark, { props: { icon: "emoji:🐝", name: "bees" } }).text()).toBe("🐝");
    expect(mountAttached(UiEntityMark, { props: { icon: "home", icons } }).find("path").attributes("d")).toBe("M2 2h2");
    for (const unknown of ["file:7", "file:", "static:gone", "emoji:ab"]) {
      expect(mountAttached(UiEntityMark, { props: { icon: unknown, icons, name: "bees" } }).text()).toBe("B");
    }
  });
});

describe("own picture", () => {
  const fileUrl = (id: string): string => `/files/${id}`;

  it("is offered only when allowed, emits the picked file and passes axe", async () => {
    expect(mountAttached(UiIconField, { props: { icons } }).text()).not.toContain("Own picture");
    const w = mountAttached(UiEntityFields, { props: { modelValue: { ...values, icon: "file:7" }, ownPicture: true, fileUrl } });
    expect(w.find('[role="tab"][aria-selected="true"]').text()).toBe("Own picture");
    expect(w.findAll("img.ui-mark__picture").map((img) => img.attributes("src"))).toEqual(["/files/7", "/files/7"]);
    const file = new File(["x"], "hive.png", { type: "image/png" });
    const input = w.find<HTMLInputElement>('input[type="file"]');
    Object.defineProperty(input.element, "files", { value: [file], configurable: true });
    await input.trigger("change");
    expect(w.emitted("pick")).toEqual([[file]]);
    expect((await runAxe(document.body)).violations).toEqual([]);
    await w.findAll("button").find((b) => b.text() === "Remove picture")?.trigger("click");
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([{ ...values, icon: "" }]);
  });

  it("falls back to the letter when the picture fails to load", async () => {
    const w = mountAttached(UiEntityMark, { props: { icon: "file:7", name: "bees", fileUrl } });
    await w.find("img").trigger("error");
    expect(w.text()).toBe("B");
    await (w as unknown as { setProps: (props: Record<string, unknown>) => Promise<void> }).setProps({ icon: "file:8" });
    expect(w.find("img").attributes("src")).toBe("/files/8");
  });
});

describe("UiTagsField", () => {
  const Host = defineComponent((props: { create?: boolean }) => {
    const tags = ref(["outdoor"]);
    return () => h(UiTagsField, { modelValue: tags.value, "onUpdate:modelValue": (v: string[]) => (tags.value = v), suggestions: ["outdoor", "spring", "urgent"], create: props.create === true });
  }, { props: ["create"] });
  const chips = (root: Element): string[] => [...root.querySelectorAll(".ui-tags__chip > span")].map((chip) => chip.textContent ?? "");
  const offered = (): string[] => [...document.querySelectorAll('[role="option"]')].map((option) => option.textContent?.trim() ?? "");
  const type = async (w: ReturnType<typeof mountAttached>, value: string): Promise<void> => {
    await w.find('input[role="combobox"]').setValue(value);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await flushPromises();
  };

  it("adds a suggestion with Enter, offers no new tag unless allowed, and passes axe", async () => {
    const w = mountAttached(Host);
    await type(w, "zz");
    expect(offered()).toEqual([]);
    await type(w, "r");
    expect(offered()).toEqual(["spring", "urgent"]);
    expect((await runAxe(document.body)).violations).toEqual([]);
    await w.find('input[role="combobox"]').trigger("keydown", { key: "ArrowDown" });
    await w.find('input[role="combobox"]').trigger("keydown", { key: "Enter" });
    expect(chips(w.element)).toEqual(["outdoor", "urgent"]);
    expect(w.find<HTMLInputElement>('input[role="combobox"]').element.value).toBe("");
  });

  it("creates a new tag, and keeps the focus near after a removal", async () => {
    const w = mountAttached(Host, { props: { create: true } });
    await type(w, "Outdoor");
    expect(offered()).toEqual([]);
    await type(w, " hives ");
    expect(offered()).toEqual(["Create “hives”"]);
    await w.find('input[role="combobox"]').trigger("keydown", { key: "Enter" });
    expect(chips(w.element)).toEqual(["outdoor", "hives"]);
    const first = w.find<HTMLButtonElement>('button[aria-label="Remove tag outdoor"]');
    first.element.focus();
    await first.trigger("click");
    await flushPromises();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Remove tag hives");
    await w.find('button[aria-label="Remove tag hives"]').trigger("click");
    await flushPromises();
    expect(document.activeElement).toBe(w.find('input[role="combobox"]').element);
  });
});

describe("UiEntityFields", () => {
  it("edits the group with a preview, leaves fields out and passes axe", async () => {
    const w = mountAttached(UiEntityFields, { props: { icons, modelValue: values, nameMaxlength: 64 } });
    expect(w.find(".ui-entity__preview").text()).toContain("bees");
    expect(w.find('input[name="name"]').attributes("maxlength")).toBe("64");
    await w.find('textarea[name="description"]').setValue("Hives");
    expect(w.emitted("update:modelValue")?.[0]).toEqual([{ ...values, description: "Hives" }]);
    expect((await runAxe(document.body)).violations).toEqual([]);
    const some = mountAttached(UiEntityFields, { props: { modelValue: values, fields: ["name"] } });
    expect(some.find("textarea").exists()).toBe(false);
    expect(some.find("fieldset").exists()).toBe(false);
  });
});

describe("an invalid colour", () => {
  it("shows an error and blocks the submit of a plain form until it is fixed", async () => {
    let saves = 0;
    const invalid: boolean[] = [];
    const Host = defineComponent(() => {
      const color = ref("#3D5A80");
      const submit = (event: Event): void => {
        event.preventDefault();
        saves += 1;
      };
      return () => h("form", { novalidate: true, onSubmit: submit }, [h(UiColorField, { modelValue: color.value, "onUpdate:modelValue": (v: string | undefined) => (color.value = v ?? ""), "onUpdate:invalid": (v: boolean) => invalid.push(v) })]);
    });
    const w = mountAttached(Host);
    const hex = w.find("input.ui-field__input");
    await hex.setValue("#zzz");
    await w.find("form").trigger("submit");
    expect(w.find(".ui-field__error").text()).toBe("Enter a colour like #3D5A80.");
    expect(saves).toBe(0);
    expect(document.activeElement).toBe(hex.element);
    await hex.setValue("#112233");
    await w.find("form").trigger("submit");
    expect(saves).toBe(1);
    expect(invalid).toEqual([true, false]);
    await hex.setValue("");
    expect((hex.element as HTMLInputElement).value).toBe("");
  });

  it("holds back a UiPageForm, and an emptied box means no colour", async () => {
    const w = mountAttached(UiPageForm, { props: { title: "Edit", status: "ready" }, slots: { default: () => h(UiColorField, { modelValue: "#3D5A80" }) } });
    await w.find("input.ui-field__input").setValue("#zzz");
    await w.find("form").trigger("submit");
    await flushPromises();
    expect(w.emitted("submit")).toBeUndefined();
    await w.find("input.ui-field__input").setValue("");
    expect(w.findComponent(UiColorField).emitted("update:modelValue")?.at(-1)).toEqual([""]);
  });
});
