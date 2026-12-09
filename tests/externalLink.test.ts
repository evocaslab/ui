import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiExternalLink } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const mount = () =>
  mountAttached(UiExternalLink, {
    props: { href: "https://example.com/x" },
    slots: { default: "GitHub profile" },
    global: { plugins: [vuetify()] },
  });

describe("UiExternalLink", () => {
  it("opens in a new tab with noopener noreferrer", () => {
    const link = mount().get("a");
    expect(link.attributes("href")).toBe("https://example.com/x");
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toBe("noopener noreferrer");
  });

  it("turns a javascript: address into #", () => {
    const link = mountAttached(UiExternalLink, {
      props: { href: "javascript:alert(1)" },
      slots: { default: "Bad" },
      global: { plugins: [vuetify()] },
    }).get("a");
    expect(link.attributes("href")).toBe("#");
  });

  it("carries the hidden new-tab text in its accessible name", () => {
    const link = mount().get("a");
    expect(link.text()).toBe("GitHub profile (opens in a new tab)");
    expect(link.get(".ui-sr").text()).toBe("(opens in a new tab)");
  });

  it("shows the indicator with CSS and an empty alternative text", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-external-link::after \{[^}]*content: "\\2197" \/ ""/);
  });

  it("is an ordinary focusable link and has no axe violations", async () => {
    const wrapper = mount();
    expect(wrapper.get("a").attributes("tabindex")).toBeUndefined();
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });
});
