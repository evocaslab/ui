import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { ref } from "vue";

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

  it("moves the focus from a dropped question to its step, and leaves focus elsewhere alone", async () => {
    const failed: RunStep = { id: "c", name: "Send", state: "failed", retry: true };
    const wrapper = mount([{ id: "a", name: "Fetch", state: "done" }, failed]);
    await wrapper.get(".ui-run-steps__retry").trigger("click");
    await flushPromises();
    expect(document.activeElement?.textContent.trim()).toBe("Retry now");
    await setProps(wrapper, { steps: [{ id: "a", name: "Fetch", state: "done" }, { ...failed, state: "running" }] });
    await flushPromises();
    expect(document.activeElement).toBe(wrapper.findAll("li")[1]?.element);

    await setProps(wrapper, { steps: [{ id: "a", name: "Fetch", state: "done" }, failed] });
    await wrapper.get(".ui-run-steps__retry").trigger("click");
    await flushPromises();
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    await setProps(wrapper, { steps: [{ id: "a", name: "Fetch", state: "done" }, { ...failed, state: "running" }] });
    await flushPromises();
    expect(document.activeElement).toBe(outside);
  });

  it("drops the question when the step loses retry, so it does not come back open", async () => {
    const failed: RunStep = { id: "c", name: "Send", state: "failed", retry: true };
    const wrapper = mount([failed]);
    await wrapper.get(".ui-run-steps__retry").trigger("click");
    await flushPromises();
    await setProps(wrapper, { steps: [{ ...failed, retry: false }] });
    expect(wrapper.find("button").exists()).toBe(false);
    await setProps(wrapper, { steps: [failed] });
    expect(wrapper.find(".ui-run-steps__confirm").exists()).toBe(false);
    expect(wrapper.find(".ui-run-steps__retry").exists()).toBe(true);
  });

  it("draws a state string it does not know as unknown", () => {
    const wrapper = mountAttached(UiRunSteps, { props: { steps: [{ id: "x", name: "Paused", state: "paused" }], locale: "en" } });
    const item = wrapper.get("li");
    expect(item.get(".ui-run-steps__state").text()).toBe("Unknown");
    expect(item.classes()).toContain("ui-run-steps__item--unknown");
  });

  it("offers Retry only on a failed step", () => {
    const wrapper = mount([
      { id: "a", name: "Fetch", state: "done", retry: true },
      { id: "b", name: "Build", state: "running", retry: true },
    ]);
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("marks the running step as the current one", async () => {
    const wrapper = mount([
      { id: "a", name: "Fetch", state: "done" },
      { id: "b", name: "Build", state: "running", seconds: 3 },
      { id: "c", name: "Send", state: "waiting" },
    ]);
    const items = wrapper.findAll("li");
    expect(items.map((item) => item.attributes("aria-current"))).toEqual([undefined, "step", undefined]);
    expect(items[1]?.get(".ui-run-steps__state").text()).toBe("Running");
    expect(items[1]?.text()).toContain("3 sec");
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
  });

  it("formats durations and times, and leaves out what it cannot read", () => {
    expect([0.5, 125, 3780, -1, undefined].map((seconds) => stepDuration(seconds, "en"))).toEqual(["0.5 sec", "2 min 5 sec", "1 hr 3 min", "", ""]);
    expect(stepTime("2026-03-02T09:00:00", "en")?.iso).toBe("2026-03-02T09:00:00.000Z");
    expect(stepTime("soon", "en")).toBeUndefined();
  });

  it("rounds a duration as it is shown before it picks seconds or minutes", () => {
    expect([59.94, 59.97].map((seconds) => stepDuration(seconds, "en"))).toEqual(["59.9 sec", "1 min 0 sec"]);
  });

  it("writes a time with formatTime, redraws when what it reads changes, and keeps the machine form", async () => {
    const clock = ref("h23");
    const wrapper = mountAttached(UiRunSteps, {
      props: {
        steps: [
          { id: "a", name: "Fetch", time: "2026-03-02T09:00:00Z" },
          { id: "b", name: "Send", time: "soon" },
        ],
        formatTime: () => `on ${clock.value}`,
      },
    });
    expect(wrapper.findAll("time").map((time) => [time.attributes("datetime"), time.text()])).toEqual([["2026-03-02T09:00:00.000Z", "on h23"]]);
    clock.value = "h12";
    await flushPromises();
    expect(wrapper.get("time").text()).toBe("on h12");
  });

  it("shows a day-only time as that day, without a clock time", () => {
    expect(stepTime("2026-03-02", "en")).toEqual({ iso: "2026-03-02", text: "Mar 2, 2026" });
  });
});
