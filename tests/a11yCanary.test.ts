// The axe canary: the runner in every other test file must be able to fail (HQ practices/accessibility.md). Also the
// nav list structure (axe aria-required-children / list) for a nav whose groups are partly or wholly hidden.
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";

import { defineNav, UiNav } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

describe("axe canary", () => {
  it("reports an unnamed button and an unlabelled input in a deliberately inaccessible fragment", async () => {
    const Bad = defineComponent({ render: () => h("div", [h("button", { type: "button" }), h("input", { type: "text" })]) });
    const wrapper = mountAttached(Bad);
    const ids = (await axe.run(wrapper.element, axeOptions)).violations.map((violation) => violation.id);
    expect(ids).toContain("button-name");
    expect(ids).toContain("label");
  });
});

describe("nav list structure", () => {
  const groups = defineNav([
    { id: "a", label: "A", items: [{ id: "one", label: "One", to: "/one" }] },
    { id: "b", label: "B", items: [{ id: "two", label: "Two", to: "/two", permission: "x" }] },
  ]);

  it.each([false, true])("every list has list items only, and passes axe (flat: %s, one group hidden)", async (flat) => {
    const nav = mountAttached(UiNav, { props: { groups, url: "/one", label: "Main", flat, can: (permission?: string) => permission === undefined } });
    const lists = nav.findAll("ul");
    expect(lists.length).toBeGreaterThan(0);
    for (const list of lists) {
      expect(list.element.children.length).toBeGreaterThan(0);
      expect([...list.element.children].every((child) => child.tagName === "LI")).toBe(true);
    }
    expect(nav.text()).not.toContain("Two");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

describe("nav list structure in every state", () => {
  const states = {
    "an empty group": defineNav([{ id: "a", label: "A", items: [] }, { id: "b", label: "B", items: [{ id: "one", label: "One", to: "/one" }] }]),
    "no groups": defineNav([]),
    "every group hidden": defineNav([{ id: "a", label: "A", items: [{ id: "one", label: "One", to: "/one", permission: "x" }] }]),
  };

  it.each(Object.entries(states))("%s passes axe, collapsed or not", async (_name, groups) => {
    for (const collapsed of [false, true]) {
      const nav = mountAttached(UiNav, { props: { groups, url: "/one", label: "Main", collapsed, can: (permission?: string) => permission === undefined } });
      expect([...nav.element.querySelectorAll("ul")].every((list) => list.children.length > 0)).toBe(true);
      expect((await axe.run(nav.element, axeOptions)).violations).toEqual([]);
      cleanup();
    }
  });
});
