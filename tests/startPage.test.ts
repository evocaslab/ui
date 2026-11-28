import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { effectiveStartPage, startPageTarget, UiStartPageSetting } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const choices = [
  { id: "records", label: "Records" },
  { id: "calendar", label: "Calendar" },
  { id: "reports", label: "Reports", disabled: true },
];

afterEach(cleanup);

describe("start page contract", () => {
  const base = { choices, fallback: "records" };

  it("uses the saved choice at the app root", () => {
    expect(startPageTarget({ path: "/" }, { ...base, saved: "calendar" })).toBe("calendar");
  });

  it.each([
    ["a deep link", { path: "/records/7" }],
    ["a return-to URL", { path: "/", query: { redirect: "/records/7" } }],
    ["a hash", { path: "/", hash: "#x" }],
  ])("leaves %s alone", (_name, to) => {
    expect(startPageTarget(to, { ...base, saved: "calendar" })).toBeNull();
  });

  it.each([null, undefined, "gone", "reports"])("falls back for %s", (saved) => {
    expect(effectiveStartPage({ ...base, saved })).toBe("records");
  });

  it("redirects the root and not a refresh on a page, in a router", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ["/", "/records", "/calendar"].map((path) => ({ path, component: { render: () => null } })),
    });
    router.beforeEach((to) => {
      const id = startPageTarget(to, { ...base, saved: "calendar" });
      return id === null || `/${id}` === to.path ? true : `/${id}`;
    });
    await router.push("/");
    expect(router.currentRoute.value.path).toBe("/calendar");
    await router.push("/records");
    expect(router.currentRoute.value.path).toBe("/records");
    await router.push("/?redirect=%2Frecords%2F7");
    expect(router.currentRoute.value.path).toBe("/");
  });
});

describe("UiStartPageSetting", () => {
  const props = { choices, label: "Start page", hint: "Opens after login.", modelValue: "records" };

  it("labels the group, describes it and passes axe", async () => {
    const wrapper = mountAttached(UiStartPageSetting, { props });
    const group = wrapper.get("fieldset");
    expect(group.get("legend").text()).toBe("Start page");
    expect(group.attributes("aria-describedby")).toBeTruthy();
    expect(wrapper.findAll("input[type=radio]")).toHaveLength(3);
    expect(wrapper.get("[data-choice=reports]").attributes("disabled")).toBeDefined();
    const results = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("embedded drops the frame and keeps the legend for screen readers only", async () => {
    const plain = mountAttached(UiStartPageSetting, { props });
    expect(plain.get("fieldset").classes()).not.toContain("ui-startpage--embedded");
    plain.unmount();
    const wrapper = mountAttached(UiStartPageSetting, { props: { ...props, embedded: true } });
    const group = wrapper.get("fieldset");
    expect(group.classes()).toContain("ui-startpage--embedded");
    expect(group.get("legend").text()).toBe("Start page");
    const css = readFileSync(resolve(process.cwd(), "src/UiStartPageSetting.vue"), "utf8");
    expect(css).toContain(".ui-startpage--embedded { border: 0; padding: 0; }");
    expect(css).toContain(".ui-startpage--embedded > .ui-startpage__title { position: absolute; width: 1px; height: 1px;");
    const results = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("emits the pick and calls save", async () => {
    const save = vi.fn(() => Promise.resolve());
    const wrapper = mountAttached(UiStartPageSetting, { props: { ...props, save } });
    await wrapper.get("[data-choice=calendar]").setValue(true);
    await flushPromises();
    expect(save).toHaveBeenCalledWith("calendar");
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["calendar"]);
    expect(wrapper.find("[data-startpage-error]").exists()).toBe(false);
  });

  it("returns the previous choice and alerts when save fails", async () => {
    const save = vi.fn(() => Promise.reject(new Error("offline")));
    const current = ref("records");
    const Host = defineComponent({
      setup: () => () =>
        h(UiStartPageSetting, { ...props, modelValue: current.value, save, "onUpdate:modelValue": (value: string) => (current.value = value) }),
    });
    const wrapper = mountAttached(Host);
    await wrapper.get("[data-choice=calendar]").setValue(true);
    await flushPromises();
    expect(current.value).toBe("records");
    expect(wrapper.get("[data-startpage-error]").attributes("role")).toBe("alert");
  });
});
