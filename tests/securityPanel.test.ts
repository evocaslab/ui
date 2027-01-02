import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { h, nextTick } from "vue";

import { UI_ICONS, uiIconsKey, UiSecurityPanel } from "../src";
import SecurityPanelExample from "../demo/examples/SecurityPanelExample.vue";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

/** `mountAttached` types props as the component's own; these tests pass props by name. */
type Settable = { setProps: (props: Record<string, unknown>) => Promise<void> };

const full = {
  credentials: [{ id: "a", label: "Work laptop", created: "2026-10-01T10:00:00Z" }],
  methods: [{ id: "totp", label: "Authenticator app", created: null }],
  otherMethods: 1,
  sessions: [
    { id: "s1", label: "Firefox", current: true, lastActive: "2026-11-30T08:00:00Z" },
    { id: "s2", label: "Phone", detail: "Warsaw" },
  ],
  recoveryCodes: ["aaaa-1111", "bbbb-2222"],
};

describe("UiSecurityPanel", () => {
  it("renders the three sections in order with their parts", () => {
    const panel = mountAttached(UiSecurityPanel, { props: full });
    const titles = panel.findAll(".ui-settings-card__title").map((title) => title.text());
    expect(titles).toEqual(["Ways to sign in", "Signed-in devices", "Recovery codes"]);
    expect(panel.find(".ui-creds").exists()).toBe(true);
    expect(panel.findAll("[data-testid=session-row]")).toHaveLength(2);
    expect(panel.findAll(".ui-codes__code")).toHaveLength(2);
  });

  it("puts an icon on every card heading, which an app can swap or hide", () => {
    const paths = (panel: ReturnType<typeof mountAttached>) => panel.findAll(".ui-settings-card__title").map((title) => title.find("path").exists() && title.find("path").attributes("d"));
    expect(paths(mountAttached(UiSecurityPanel, { props: full }))).toEqual([UI_ICONS.security, UI_ICONS.devices, UI_ICONS.key]);
    const custom = mountAttached(UiSecurityPanel, { props: full, global: { provide: { [uiIconsKey as symbol]: { key: "M0 0h1", devices: "" } } } });
    expect(paths(custom)).toEqual([UI_ICONS.security, false, "M0 0h1"]);
  });

  it("leaves the sessions card out with show-sessions false, and Rename out with renamable false", () => {
    const panel = mountAttached(UiSecurityPanel, { props: { ...full, showSessions: false, renamable: false } });
    expect(panel.findAll(".ui-settings-card__title").map((title) => title.text())).toEqual(["Ways to sign in", "Recovery codes"]);
    expect(panel.find("[data-testid=sec-sessions]").exists()).toBe(false);
    expect(panel.find("[data-rename]").exists()).toBe(false);
    expect(mountAttached(UiSecurityPanel, { props: full }).find("[data-rename]").exists()).toBe(true);
  });

  it("each slot replaces its section's content", () => {
    const panel = mountAttached(UiSecurityPanel, {
      props: full,
      slots: { factors: () => h("p", { id: "f" }, "F"), sessions: () => h("p", { id: "s" }, "S"), recovery: () => h("p", { id: "r" }, "R") },
    });
    for (const id of ["f", "s", "r"]) expect(panel.find(`#${id}`).exists()).toBe(true);
    expect(panel.find(".ui-creds").exists()).toBe(false);
    expect(panel.find("[data-testid=session-row]").exists()).toBe(false);
    expect(panel.find(".ui-codes").exists()).toBe(false);
  });

  it("shows an empty state, not a blank card, for a section without data", () => {
    const panel = mountAttached(UiSecurityPanel);
    expect(panel.get("[data-testid=sec-factors-empty]").text()).toContain("No sign-in factors");
    expect(panel.get("[data-testid=sec-sessions-empty]").text()).toContain("No other signed-in devices");
    expect(panel.get("[data-testid=sec-recovery-empty]").text()).toContain("no recovery codes");
  });

  it("shows the second-factor banner above the cards only when required", () => {
    expect(mountAttached(UiSecurityPanel).find("[data-testid=factor-banner-soon]").exists()).toBe(false);
    const panel = mountAttached(UiSecurityPanel, { props: { deadline: "2026-12-31T00:00:00Z" } });
    const banner = panel.get("[data-testid=factor-banner-soon]").element;
    const card = panel.get(".ui-settings-card").element;
    expect(banner.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("bubbles the events of its parts", async () => {
    const panel = mountAttached(UiSecurityPanel, { props: full });
    await panel.get("[data-testid=session-row]:last-child button").trigger("click");
    expect(panel.emitted("revokeSession")).toEqual([["s2"]]);
    await panel.get("[data-testid=credential-row] button[aria-label='Remove Work laptop']").trigger("click");
    expect(panel.emitted("remove")).toEqual([["a"]]);
    const generate = panel.findAll("button").find((button) => button.text() === "Generate new codes");
    await generate?.trigger("click");
    expect(panel.emitted("generateCodes")).toHaveLength(1);
    const enrol = mountAttached(UiSecurityPanel, { props: { mustEnrol: true } });
    expect(enrol.find("[data-testid=factor-banner-now]").exists()).toBe(true);
  });

  it("emits enrol from the banner", async () => {
    const panel = mountAttached(UiSecurityPanel, { props: { deadline: "2026-12-31T00:00:00Z" } });
    await panel.get("[data-testid=factor-banner-enrol]").trigger("click");
    expect(panel.emitted("enrol")).toHaveLength(1);
  });

  it("the current device has no Sign out button; the others name the device", () => {
    const panel = mountAttached(UiSecurityPanel, { props: full });
    const [current, other] = panel.findAll("[data-testid=session-row]");
    expect(current?.find("button").exists()).toBe(false);
    expect(current?.text()).toContain("This device");
    expect(other?.get("button").attributes("aria-label")).toBe("Sign out Phone");
  });

  it("keeps the keyboard order equal to the visual order", () => {
    const panel = mountAttached(UiSecurityPanel, { props: { ...full, deadline: "2026-12-31T00:00:00Z" } });
    const sections = ["[data-testid=factor-banner-soon]", "[data-testid=sec-factors]", "[data-testid=sec-sessions]", "[data-testid=sec-recovery]"];
    const order = panel.findAll("button").map((el) => sections.findIndex((selector) => el.element.closest(selector) !== null));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(4);
  });

  it("shows a method set up with an unknown date as Set up, with no date and a Remove button", async () => {
    const panel = mountAttached(UiSecurityPanel, { props: { ...full, methods: [{ id: "totp", label: "Authenticator app", created: true }], locale: "en" } });
    const row = panel.get("[data-testid=method-row]");
    expect(row.text()).toContain("Set up");
    expect(row.text()).not.toMatch(/added|Not set up/iu);
    expect(row.find("[data-testid=method-remove]").exists()).toBe(true);
    expect(row.find("[data-testid=method-setup]").exists()).toBe(false);
    expect(await axe.run(panel.element as HTMLElement, axeOptions).then((r) => r.violations)).toEqual([]);
  });

  it("shows the number of unused recovery codes without the codes, and nothing when it is not given", async () => {
    const mount = (left: number | undefined) => mountAttached(UiSecurityPanel, { props: { ...full, recoveryCodes: [], recoveryCodesLeft: left } });
    const panel = mount(7);
    expect(panel.get("[data-testid=sec-recovery-left]").text()).toBe("Unused recovery codes: 7");
    expect(panel.find(".ui-codes__code").exists()).toBe(false);
    expect(mount(0).get("[data-testid=sec-recovery-left]").text()).toBe("Unused recovery codes: 0");
    expect(mount(undefined).find("[data-testid=sec-recovery-left]").exists()).toBe(false);
    expect(await axe.run(panel.element as HTMLElement, axeOptions).then((r) => r.violations)).toEqual([]);
  });

  it("emits revoke-others from a Sign out all other devices button, only when another device is listed", async () => {
    const panel = mountAttached(UiSecurityPanel, { props: full });
    await panel.get("[data-testid=sessions-revoke-others]").trigger("click");
    expect(panel.emitted("revokeOthers")).toHaveLength(1);
    const onlyCurrent = mountAttached(UiSecurityPanel, { props: { ...full, sessions: [{ id: "s1", label: "Firefox", current: true }] } });
    expect(onlyCurrent.find("[data-testid=sessions-revoke-others]").exists()).toBe(false);
    const busy = mountAttached(UiSecurityPanel, { props: { ...full, busy: true } });
    expect(busy.get("[data-testid=sessions-revoke-others]").attributes("aria-disabled")).toBe("true");
    expect(await axe.run(panel.element as HTMLElement, axeOptions).then((r) => r.violations)).toEqual([]);
  });

  it.each([
    ["showFactors", "sec-factors"],
    ["showSessions", "sec-sessions"],
    ["showRecovery", "sec-recovery"],
  ])("leaves one card out with %s false and keeps the other two", (prop, testid) => {
    const panel = mountAttached(UiSecurityPanel, { props: { ...full, [prop]: false } });
    expect(panel.find(`[data-testid=${testid}]`).exists()).toBe(false);
    expect(panel.findAll(".ui-settings-card")).toHaveLength(2);
  });

  it("puts the before slot between the alert and the first card, and the after slot below the last", () => {
    const panel = mountAttached(UiSecurityPanel, {
      props: { ...full, error: "Not saved" },
      slots: { before: () => h("p", { id: "b" }, "B"), after: () => h("p", { id: "a" }, "A") },
    });
    const order = [...panel.element.querySelectorAll("[role=alert], #b, .ui-settings-card, #a")].map((el) => el.id || el.getAttribute("data-testid") || el.getAttribute("role"));
    expect(order).toEqual(["alert", "b", "sec-factors", "sec-sessions", "sec-recovery", "a"]);
  });

  it("offers I saved the codes only when asked and codes are on screen, then moves focus to Generate", async () => {
    const button = "[data-testid=sec-codes-saved]";
    expect(mountAttached(UiSecurityPanel, { props: full }).find(button).exists()).toBe(false);
    expect(mountAttached(UiSecurityPanel, { props: { confirmCodesSaved: true } }).find(button).exists()).toBe(false);
    const panel = mountAttached(UiSecurityPanel, { props: { ...full, confirmCodesSaved: true, recoveryCodesLeft: 2 } });
    await panel.get(button).trigger("click");
    expect(panel.emitted("codesSaved")).toHaveLength(1);
    await (panel as unknown as Settable).setProps({ recoveryCodes: [] });
    await nextTick();
    expect(document.activeElement).toBe(panel.get("[data-testid=sec-generate]").element);
    expect(panel.find("[data-testid=sec-recovery-empty]").exists()).toBe(false);
    expect(await axe.run(panel.element as HTMLElement, axeOptions).then((r) => r.violations)).toEqual([]);
  });

  it("keeps focus in the recovery card when Generate is off after the codes are put away", async () => {
    const panel = mountAttached(UiSecurityPanel, { props: { ...full, confirmCodesSaved: true, canGenerateCodes: false } });
    await panel.get("[data-testid=sec-codes-saved]").trigger("click");
    await (panel as unknown as Settable).setProps({ recoveryCodes: [] });
    await nextTick();
    expect(panel.get("[data-testid=sec-recovery]").element.contains(document.activeElement)).toBe(true);
  });

  it("passes axe, filled and empty", async () => {
    for (const props of [full, {}, { ...full, mustEnrol: true, error: "Not saved" }]) {
      const panel = mountAttached(UiSecurityPanel, { props });
      expect(await axe.run(panel.element as HTMLElement, axeOptions).then((r) => r.violations)).toEqual([]);
    }
  });

  it("the demo example renders", () => {
    expect(mountAttached(SecurityPanelExample).find(".ui-sec").exists()).toBe(true);
  });
});
