import { mount } from "@vue/test-utils";
import axe from "axe-core";
import { nextTick } from "vue";
import { describe, expect, it } from "vitest";

import { RouteAnnouncer } from "../src";
import { axeOptions } from "./helpers";

const text = (w: ReturnType<typeof mount>) => w.get("[data-testid=route-announcer]").text();

describe("RouteAnnouncer", () => {
  it("is a polite, atomic live region with no accessibility violations", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "Home" }, attachTo: document.body });
    const region = w.get("[data-testid=route-announcer]");
    expect(region.attributes("aria-live")).toBe("polite");
    expect(region.attributes("aria-atomic")).toBe("true");
    expect(region.attributes("role")).toBe("status");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    w.unmount();
  });

  it("leaves the first load to the browser", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "Home" } });
    await nextTick();
    expect(text(w)).toBe("");
  });

  it("announces the new title after a path change, once it is loaded", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "Home" } });
    await w.setProps({ path: "/reports", title: "" });
    expect(text(w)).toBe("");
    await w.setProps({ title: "Reports" });
    expect(text(w)).toBe("Reports");
  });

  it("does not repeat the title when it changes without a navigation", async () => {
    const w = mount(RouteAnnouncer, { props: { path: "/", title: "Home" } });
    await w.setProps({ path: "/a", title: "A" });
    expect(text(w)).toBe("A");
    await w.setProps({ title: "A (3)" });
    expect(text(w)).toBe("A");
  });
});
