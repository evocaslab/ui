import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";

import { UiRunSteps, type RunStep } from "../src";
import { stepDuration, stepTime } from "../src/runSteps";
import { cleanup, mountAttached, runAxe, setProps, settleAxe } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const steps: RunStep[] = [
  { id: "a", name: "Fetch", state: "done", seconds: 2 },
  { id: "b", name: "Build", state: "done" },
  { id: "c", name: "Send", state: "failed", cause: "No answer", retry: true },
  { id: "d", name: "Clean", state: "skipped", branch: "Nothing to clean" },
  { id: "e", name: "Close" },
];

const mount = (list: RunStep[] = steps) => mountAttached(UiRunSteps, { props: { steps: list, locale: "en" } });

describe("UiRunSteps", () => {
  it("names every state in words, with the cause and branch in place, and never draws a missing state as done", async () => {
    const wrapper = mount();
    const items = wrapper.findAll("li");
    expect(items.map((item) => item.get(".ui-run-steps__state").text())).toEqual(["Done", "Done", "Failed", "Skipped", "Unknown"]);
    expect(items[2]?.text()).toContain("No answer");
    expect(items[3]?.text()).toContain("Nothing to clean");
    expect(items.every((item) => item.find("svg[aria-hidden='true']").exists())).toBe(true);
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
  });

  it("says which steps will not run again before it emits retry, and keeps the focus", async () => {
    const wrapper = mount();
    const retry = wrapper.get("button");
    expect(retry.attributes("aria-label")).toBe("Retry: Send");
    await retry.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Already done, will not run again: Fetch and Build.");
    expect(wrapper.emitted("retry")).toBeUndefined();
    expect(document.activeElement?.textContent.trim()).toBe("Retry now");
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
    await wrapper.get(".ui-run-steps__confirm").trigger("click");
    await flushPromises();
    expect(wrapper.emitted("retry")).toEqual([["c"]]);
    expect(document.activeElement).toBe(wrapper.findAll("li")[2]?.element);
  });

  it("closes the question on Escape or Cancel and returns the focus to Retry", async () => {
    const wrapper = mount([{ id: "c", name: "Send", state: "failed", retry: true }]);
    for (const close of [
      () => wrapper.get(".ui-run-steps__confirm").trigger("keydown", { key: "Escape" }),
      () => wrapper.findAll("button")[1]?.trigger("click"),
    ]) {
      await wrapper.get("button").trigger("click");
      await flushPromises();
      expect(wrapper.text()).toContain("No earlier step is done");
      await close();
      await flushPromises();
      expect(document.activeElement).toBe(wrapper.get(".ui-run-steps__retry").element);
    }
    expect(wrapper.emitted("retry")).toBeUndefined();
  });

  it("counts a done step below the failed one, and drops the question when the step stops failing", async () => {
    const failed: RunStep = { id: "c", name: "Send", state: "failed", retry: true };
    const wrapper = mount([failed, { id: "p", name: "Parallel", state: "done" }]);
    await wrapper.get("button").trigger("click");
    expect(wrapper.text()).toContain("will not run again: Parallel.");
    await setProps(wrapper, { steps: [{ ...failed, state: "running" }] });
    await setProps(wrapper, { steps: [failed] });
    expect(wrapper.find(".ui-run-steps__confirm").exists()).toBe(false);
  });

  it("formats durations and times, and leaves out what it cannot read", () => {
    expect([0.5, 125, 3780, -1, undefined].map((seconds) => stepDuration(seconds, "en"))).toEqual(["0.5 sec", "2 min 5 sec", "1 hr 3 min", "", ""]);
    expect(stepTime("2026-03-02T09:00:00", "en")?.iso).toBe("2026-03-02T09:00:00.000Z");
    expect(stepTime("soon", "en")).toBeUndefined();
  });
});
