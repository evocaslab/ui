import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UiAboutPanel, buildAboutDiagnostics } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const brand = { name: "Demo", tagline: "Plain and quick", mission: "Lighter work." };
const page = { version: "1.4.0", build: "a1b2c3", date: "2026-11-02" };
const rows = [{ label: "Environment", value: "staging" }];

function reduce(on: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: on && query.includes("reduce"),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe("UiAboutPanel", () => {
  it("shows the brand header and the version rows", () => {
    const wrapper = mountAttached(UiAboutPanel, { props: { brand, page } });
    expect(wrapper.text()).toContain("Demo");
    expect(wrapper.text()).toContain("Plain and quick");
    expect(wrapper.text()).toContain("Lighter work.");
    expect(wrapper.text()).toContain("1.4.0");
  });

  it("basic hides the staff rows, full shows them", () => {
    const basic = mountAttached(UiAboutPanel, { props: { brand, page, rows } });
    expect(basic.find("[data-testid=about-staff]").exists()).toBe(false);
    const full = mountAttached(UiAboutPanel, { props: { brand, page, rows, detail: "full" } });
    expect(full.find("[data-testid=about-staff]").text()).toContain("staging");
  });

  it("offers replay only when animated, and replay reloads the logo", async () => {
    reduce(false);
    const still = mountAttached(UiAboutPanel, { props: { brand, logoSrc: "/logo.svg" } });
    expect(still.find("[data-testid=about-replay]").exists()).toBe(false);
    const wrapper = mountAttached(UiAboutPanel, { props: { brand, logoSrc: "/logo.svg", animated: true } });
    expect(wrapper.find("[data-testid=about-logo]").attributes("src")).toBe("/logo.svg");
    await wrapper.find("[data-testid=about-replay]").trigger("click");
    expect(wrapper.find("[data-testid=about-logo]").attributes("src")).toBe("/logo.svg?play=1");
  });

  it("under reduced motion shows the still frame and no replay", () => {
    reduce(true);
    const wrapper = mountAttached(UiAboutPanel, { props: { brand, logoSrc: "/logo.svg", stillSrc: "/still.svg", animated: true } });
    expect(wrapper.find("[data-testid=about-logo]").attributes("src")).toBe("/still.svg");
    expect(wrapper.find("[data-testid=about-replay]").exists()).toBe(false);
  });

  it("copies the rows as text", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const wrapper = mountAttached(UiAboutPanel, { props: { brand, page, rows, detail: "full" } });
    await wrapper.find("[data-testid=about-copy]").trigger("click");
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith("Demo\nThis page: 1.4.0 · build a1b2c3 · 2026-11-02\nEnvironment: staging");
    expect(wrapper.find("[role=status]").text()).toBe("Copied");
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("shows Report a problem only when the app can send it, and emits report", async () => {
    const without = mountAttached(UiAboutPanel, { props: { brand, page } });
    expect(without.find("[data-testid=about-report]").exists()).toBe(false);
    cleanup();
    const wrapper = mountAttached(UiAboutPanel, { props: { brand, page, reportable: true } });
    const button = wrapper.get("[data-testid=about-report]");
    expect(button.text()).toBe("Report a problem");
    await button.trigger("click");
    expect(wrapper.emitted("report")).toHaveLength(1);
  });

  it("copies the problem report text when it has a source, with secrets redacted", async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const source = { app: "Demo", version: "1.4.0", errors: [{ message: "failed with token=abc123", ticked: true }] };
    const wrapper = mountAttached(UiAboutPanel, { props: { brand, page, source } });
    await wrapper.find("[data-testid=about-copy]").trigger("click");
    await flushPromises();
    const copied = String(writeText.mock.calls[0]?.[0]);
    expect(copied).toContain("Recent errors:");
    expect(copied).toContain("1.4.0");
    expect(copied).toContain("token=[redacted]");
    Reflect.deleteProperty(navigator, "clipboard");
  });

  describe("changelog", () => {
    const changelog = [
      { version: "1.3.0", date: "2026-10-01", items: ["Older fix"] },
      { version: "1.4.0", date: "2026-11-02", items: [{ text: "Faster lists", kind: "added" }, "Smaller bundle"] },
    ];

    it("shows the headline version and the build line", () => {
      const wrapper = mountAttached(UiAboutPanel, { props: { brand, page } });
      expect(wrapper.get("[data-testid=about-version]").text()).toContain("1.4.0");
      expect(wrapper.get("[data-testid=about-version]").text()).toContain("build a1b2c3 · 2026-11-02");
    });

    it("hides the section without a changelog and shows an empty state for an empty one", () => {
      expect(mountAttached(UiAboutPanel, { props: { brand, page } }).find("[data-testid=about-changelog]").exists()).toBe(false);
      const empty = mountAttached(UiAboutPanel, { props: { brand, page, changelog: [] } });
      expect(empty.get("[data-testid=about-changelog-empty]").text()).toContain("No changes");
    });

    it("lists entries newer than the last seen version first and folds the rest, then records the version", () => {
      localStorage.setItem("ui-about-seen:demo-seen", JSON.stringify("1.3.0"));
      const wrapper = mountAttached(UiAboutPanel, { props: { brand, page, changelog, appId: "demo-seen" } });
      expect(wrapper.get("[data-testid=about-changelog-new]").text()).toContain("Faster lists");
      expect(wrapper.get("[data-testid=about-changelog-new]").text()).not.toContain("Older fix");
      expect(wrapper.get("[data-testid=about-changelog-older]").text()).toContain("Older fix");
      expect(localStorage.getItem("ui-about-seen:demo-seen")).toBe(JSON.stringify("1.4.0"));
      cleanup();
      const again = mountAttached(UiAboutPanel, { props: { brand, page, changelog, appId: "demo-seen" } });
      expect(again.find("[data-testid=about-changelog-new]").exists()).toBe(false);
    });

    it("counts nothing as new on a first visit", () => {
      const wrapper = mountAttached(UiAboutPanel, { props: { brand, page, changelog, appId: "demo-first" } });
      expect(wrapper.find("[data-testid=about-changelog-new]").exists()).toBe(false);
      expect(wrapper.get("[data-testid=about-changelog-older]").text()).toContain("Faster lists");
    });

    it("is axe clean with a long changelog", async () => {
      const wrapper = mountAttached(UiAboutPanel, { props: { brand, page, changelog, appId: "demo-axe" } });
      const result = await axe.run(wrapper.element, axeOptions);
      expect(result.violations).toEqual([]);
    });
  });

  it("is axe clean", async () => {
    const wrapper = mountAttached(UiAboutPanel, { props: { brand, page, rows, detail: "full", logoSrc: "/logo.svg", animated: true, reportable: true } });
    const result = await axe.run(wrapper.element, axeOptions);
    expect(result.violations).toEqual([]);
  });
});

describe("buildAboutDiagnostics", () => {
  it("leaves the extra rows out at the basic level", () => {
    expect(buildAboutDiagnostics({ name: "Demo", page, rows })).toBe("Demo\nPage: 1.4.0 · build a1b2c3 · 2026-11-02");
  });
});
