// Section headings draw the icon they are given, and a developer hears about a tab without one.
import { afterEach, describe, expect, it, vi } from "vitest";

import { UiSettingsCard, UiTabs } from "../src";
import { cleanup, mountAttached } from "./helpers";

const PATH = "M3 3h18v4H3z";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("icons where expected", () => {
  it("draws a settings card's icon, hidden from readers, and keeps the title as its name", () => {
    const card = mountAttached(UiSettingsCard, { props: { title: "Theme", icon: PATH } });
    const svg = card.element.querySelector("h3 > svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.querySelector("path")?.getAttribute("d")).toBe(PATH);
    expect(card.element.querySelector("h3")?.textContent.trim()).toBe("Theme");
  });

  it("warns about the tabs without an icon only", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mountAttached(UiTabs, { props: { modelValue: "a", label: "Views", tabs: [{ id: "a", label: "A", icon: PATH }, { id: "b", label: "B" }] } });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("tabs without an icon: b (");
    warn.mockClear();
    mountAttached(UiTabs, { props: { modelValue: "a", label: "Views", tabs: [{ id: "a", label: "A", icon: PATH }] } });
    expect(warn).not.toHaveBeenCalled();
  });
});
