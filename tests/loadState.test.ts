import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

import SectionLoadExample from "../demo/examples/SectionLoadExample.vue";
import { UiListState, UiLoadSection, usePageLoad, UserFacingError, useSectionLoad } from "../src";
import { expectNoStale, gateRequests } from "../src/testing";
import { axeOptions, cleanup, mountAttached, setProps, vuetify } from "./helpers";

const global = { plugins: [vuetify()] };

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("useSectionLoad", () => {
  it("reports pending when there is no data yet", () => {
    const load = useSectionLoad({ data: ref(undefined), isPending: ref(true) }, ref("a"));
    expect(load.state.value).toBe("pending");
    expect(load.isPending.value).toBe(true);
    expect(load.data.value).toBeUndefined();
    expect(load.previousData.value).toBeUndefined();
  });

  it("reports fresh when data belongs to the current key", () => {
    const load = useSectionLoad({ data: ref({ id: "a", name: "Alpha" }), isPending: ref(false) }, ref("a"), {
      keyOf: (row) => row.id,
    });
    expect(load.state.value).toBe("fresh");
    expect(load.isFresh.value).toBe(true);
    expect(load.data.value).toEqual({ id: "a", name: "Alpha" });
    expect(load.previousData.value).toBeUndefined();
  });

  it("reports seed when partial data is supplied while the full answer loads", () => {
    const load = useSectionLoad({ data: ref(undefined), isPending: ref(true) }, ref("b"), {
      seed: ref({ id: "b", name: "Beta (summary)" }),
    });
    expect(load.state.value).toBe("seed");
    expect(load.isSeed.value).toBe(true);
    expect(load.data.value).toEqual({ id: "b", name: "Beta (summary)" });
    expect(load.previousData.value).toBeUndefined();
  });

  it("reports previous when data belongs to the prior key and hides it from data", () => {
    const key = ref("a");
    const data = ref<{ id: string; name: string } | undefined>({ id: "a", name: "Alpha" });
    const isPlaceholderData = ref(false);
    const load = useSectionLoad({ data, isPlaceholderData }, key, { keyOf: (row) => row.id });

    expect(load.state.value).toBe("fresh");
    key.value = "b";
    isPlaceholderData.value = true;

    expect(load.state.value).toBe("previous");
    expect(load.isPrevious.value).toBe(true);
    expect(load.data.value).toBeUndefined();
    expect(load.previousData.value).toEqual({ id: "a", name: "Alpha" });
  });

  it("detects previous data via keyOf even when isPlaceholderData is not set", () => {
    const key = ref("a");
    const data = ref({ id: "a", name: "Alpha" });
    const load = useSectionLoad({ data }, key, { keyOf: (row) => row.id });

    key.value = "b";
    expect(load.state.value).toBe("previous");
    expect(load.data.value).toBeUndefined();
    expect(load.previousData.value).toEqual({ id: "a", name: "Alpha" });
  });

  it("reports failed when there is no fresh data and keeps refreshFailed when fresh data exists", () => {
    const error = ref<Error | null>(new Error("Offline"));
    const failed = useSectionLoad({ data: ref(undefined), error }, ref("a"));
    expect(failed.state.value).toBe("failed");
    expect(failed.isFailed.value).toBe(true);
    expect(failed.data.value).toBeUndefined();
    expect(failed.refreshFailed.value).toBe(false);

    const refresh = useSectionLoad({ data: ref({ id: "a", name: "Alpha" }), error }, ref("a"), {
      keyOf: (row) => row.id,
    });
    expect(refresh.state.value).toBe("fresh");
    expect(refresh.data.value).toEqual({ id: "a", name: "Alpha" });
    expect(refresh.refreshFailed.value).toBe(true);
    expect(refresh.error.value).toBe(error.value);
  });

  it("reports failed, not fresh, when a new key fails while the old data stays", () => {
    const key = ref("a");
    const data = ref({ name: "Alpha" });
    const error = ref<Error | null>(null);
    const isFetching = ref(false);
    const load = useSectionLoad({ data, error, isFetching }, key);
    const page = usePageLoad([load]);
    expect(load.state.value).toBe("fresh");

    key.value = "b";
    isFetching.value = true;
    expect(load.state.value).toBe("previous");

    isFetching.value = false;
    error.value = new Error("HTTP 500");
    expect(load.state.value).toBe("failed");
    expect(load.data.value).toBeUndefined();
    expect(load.previousData.value).toEqual({ name: "Alpha" });
    expect(page.canWrite.value).toBe(false);
  });

  it("stays fresh with refreshFailed when a refresh of the same key fails", () => {
    const data = ref({ name: "Alpha" });
    const error = ref<Error | null>(null);
    const load = useSectionLoad({ data, error }, ref("a"));
    expect(load.state.value).toBe("fresh");

    error.value = new Error("HTTP 500");
    expect(load.state.value).toBe("fresh");
    expect(load.data.value).toEqual({ name: "Alpha" });
    expect(load.refreshFailed.value).toBe(true);
  });

  it("does not take data first shown during a refresh for the next key's data", () => {
    const key = ref("a");
    const data = ref({ name: "Alpha" });
    const error = ref<Error | null>(null);
    const isFetching = ref(true);
    const load = useSectionLoad({ data, error, isFetching }, key);
    expect(load.state.value).toBe("fresh");

    key.value = "b";
    expect(load.state.value).toBe("previous");
    isFetching.value = false;
    error.value = new Error("HTTP 500");
    expect(load.state.value).toBe("failed");
  });

  it("keeps no query library among package dependencies", () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies });
    expect(deps.filter((name) => /query|swr|apollo|urql/iu.test(name))).toEqual([]);
  });
});

describe("usePageLoad", () => {
  it("announces once per switch and gates write controls until every section is fresh", async () => {
    const s1Pending = ref(false);
    const s2Pending = ref(false);
    const s1 = useSectionLoad({ data: ref("one"), isPending: s1Pending }, ref("a"));
    const s2 = useSectionLoad({ data: ref("two"), isPending: s2Pending }, ref("a"));
    const page = usePageLoad([s1, s2], { loadingText: "Switching…", readyText: "Ready." });

    expect(page.canWrite.value).toBe(true);
    expect(page.isSwitching.value).toBe(false);

    const s1Data = ref<string | undefined>(undefined);
    const s2Data = ref<string | undefined>(undefined);
    const switching1 = useSectionLoad({ data: s1Data, isPending: ref(true) }, ref("b"));
    const switching2 = useSectionLoad({ data: s2Data, isPending: ref(true) }, ref("b"));
    const switchingPage = usePageLoad([switching1, switching2], { loadingText: "Switching…", readyText: "Ready." });

    expect(switchingPage.canWrite.value).toBe(false);
    expect(switchingPage.isSwitching.value).toBe(true);
    expect(switchingPage.announcement.value).toBe("Switching…");

    s1Data.value = "one-b";
    await flushPromises();
    expect(switchingPage.isSwitching.value).toBe(true);
    expect(switchingPage.announcement.value).toBe("Switching…");

    s2Data.value = "two-b";
    await flushPromises();
    expect(switchingPage.isSwitching.value).toBe(false);
    expect(switchingPage.canWrite.value).toBe(true);
    expect(switchingPage.announcement.value).toBe("Ready.");
  });
});

describe("UiLoadSection with load", () => {
  it("marks previous data inert and busy so expectNoStale passes", async () => {
    const load = useSectionLoad(
      { data: ref({ id: "a", name: "Alpha" }), isPlaceholderData: ref(true), isFetching: ref(true) },
      ref("b"),
      { keyOf: (row) => row.id },
    );
    const w = mountAttached(UiLoadSection, {
      props: { label: "Details", load, testid: "details" },
      slots: { default: "<p>Alpha</p>" },
      global,
    });
    expect(w.attributes("aria-busy")).toBe("true");
    expect(w.attributes("inert")).toBeDefined();
    expect(() => expectNoStale(w.element, ["Alpha"])).not.toThrow();
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("keeps good data on screen and adds one quiet line with Retry when a refresh fails", async () => {
    const load = useSectionLoad(
      { data: ref({ id: "a", name: "Alpha" }), error: ref(new UserFacingError("Server busy")) },
      ref("a"),
      { keyOf: (row) => row.id },
    );
    const w = mountAttached(UiLoadSection, {
      props: { label: "Details", load, testid: "details" },
      slots: { default: "<p>Alpha</p>" },
      global,
    });
    expect(w.text()).toContain("Alpha");
    const line = w.get("[data-testid=details-refresh-error]");
    expect(line.attributes("role")).toBe("status");
    expect(line.text()).toContain("Server busy");
    await line.find("button").trigger("click");
    expect(w.emitted("retry")).toHaveLength(1);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("keeps reduced motion rules for the previous overlay in shell.css", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-load__refresh-error/u);
    expect(css).toMatch(/\.ui-load__previous/u);
  });
});

describe("UiListState reloading delay", () => {
  it("shows the busy overlay only after 300 ms", async () => {
    vi.useFakeTimers();
    const w = mountAttached(UiListState, {
      props: { status: "ready", reloading: true },
      slots: { default: "<p>Rows</p>" },
      global,
    });
    expect(w.attributes("aria-busy")).toBe("false");
    vi.advanceTimersByTime(299);
    await flushPromises();
    expect(w.attributes("aria-busy")).toBe("false");
    vi.advanceTimersByTime(1);
    await flushPromises();
    expect(w.attributes("aria-busy")).toBe("true");
    await setProps(w, { reloading: false });
    await flushPromises();
    expect(w.attributes("aria-busy")).toBe("false");
  });
});

describe("testing helpers: gateRequests and expectNoStale", () => {
  it("releases requests last by turn in reverse order", async () => {
    const gate = gateRequests<string>();
    const results: string[] = [];
    const first = gate.request("first").then((value) => results.push(value));
    const second = gate.request("second").then((value) => results.push(value));
    expect(gate.pending).toHaveLength(2);

    await gate.releaseAllReversed((req) => `answer-${req.label ?? req.index}`);
    await Promise.all([first, second]);
    expect(results).toEqual(["answer-second", "answer-first"]);
  });

  it("passes on the demo and fails on the same demo with the marks taken off", () => {
    const w = mountAttached(SectionLoadExample, { global });
    expect(() => expectNoStale(w.element, ["Previous item"])).not.toThrow();

    const section = w.get("[data-load-state=previous]").element;
    section.removeAttribute("inert");
    section.removeAttribute("aria-busy");
    expect(() => expectNoStale(w.element, ["Previous item"])).toThrow(/Previous item/u);
  });

  it("fails on unmarked old data and passes when wrapped in inert or aria-busy", () => {
    const unmarked = document.createElement("div");
    unmarked.innerHTML = "<p>Old item title</p>";
    expect(() => expectNoStale(unmarked, ["Old item title"])).toThrow(/Old item title/u);

    const inert = document.createElement("div");
    inert.setAttribute("inert", "");
    inert.innerHTML = "<p>Old item title</p>";
    expect(() => expectNoStale(inert, ["Old item title"])).not.toThrow();

    const busy = document.createElement("div");
    busy.setAttribute("aria-busy", "true");
    busy.innerHTML = "<p>Old item title</p>";
    expect(() => expectNoStale(busy, ["Old item title"])).not.toThrow();
  });
});
