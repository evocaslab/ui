import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_SHELL_TEXT, formatCredentialDate, uiShellConfigKey, UiSecondFactorBanner } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const mount = (props: Record<string, unknown> = {}) => mountAttached(UiSecondFactorBanner, { props });

describe("UiSecondFactorBanner", () => {
  it("renders nothing without a deadline or mustEnrol", () => {
    const wrapper = mount();
    expect(wrapper.find(".ui-banner").exists()).toBe(false);
    expect(wrapper.find("button").exists()).toBe(false);
    cleanup();
    expect(mount({ deadline: null, mustEnrol: false }).find(".ui-banner").exists()).toBe(false);
  });

  it("before the deadline warns with the day and a button that emits enrol", async () => {
    const wrapper = mount({ deadline: "2026-12-31", locale: "en-GB" });
    const banner = wrapper.get(".ui-banner");
    expect(banner.classes()).toContain("ui-banner--warning");
    expect(wrapper.get(".ui-banner-region").attributes("role")).toBe("alert");
    expect(banner.text()).toContain(DEFAULT_SHELL_TEXT.factorSoonTitle);
    expect(banner.text()).toContain(formatCredentialDate("2026-12-31", "en-GB"));
    expect(banner.text()).not.toContain("{n}");
    const button = wrapper.get("button");
    expect(button.text()).toBe(DEFAULT_SHELL_TEXT.factorEnrol);
    await button.trigger("click");
    expect(wrapper.emitted("enrol")).toHaveLength(1);
  });

  it("accepts a Date as the deadline", () => {
    const day = new Date(2026, 11, 31);
    expect(mount({ deadline: day, locale: "en-GB" }).text()).toContain(formatCredentialDate(day, "en-GB"));
  });

  it("with mustEnrol shows the limited-session error, no button, and wins over a deadline", () => {
    const wrapper = mount({ mustEnrol: true, deadline: "2026-12-31" });
    const banner = wrapper.get(".ui-banner");
    expect(banner.classes()).toContain("ui-banner--error");
    expect(banner.text()).toContain(DEFAULT_SHELL_TEXT.factorNowText);
    expect(banner.text()).not.toContain(DEFAULT_SHELL_TEXT.factorSoonTitle);
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("takes its texts from the shell config", () => {
    const wrapper = mountAttached(UiSecondFactorBanner, {
      props: { mustEnrol: true },
      global: { provide: { [uiShellConfigKey as symbol]: { text: { factorNowText: "Лише сторінка облікового запису." } } } },
    });
    expect(wrapper.text()).toContain("Лише сторінка облікового запису.");
  });

  it("passes axe in both states", async () => {
    mount({ deadline: "2026-12-31" });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    cleanup();
    mount({ mustEnrol: true });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});
