// One voice for statuses: a status line that comes and goes is said through the shared region, which is in the page before
// its text, and no component shows the technical message of an error.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";

import { UiImportDialog, UiLoadSection, UiPasskeyReason, UiStatCard, UserFacingError } from "../src";
import { cleanup, mountAttached, setProps, vuetify } from "./helpers";

const SRC = resolve(process.cwd(), "src");
const TAG = /<[a-zA-Z][\w-]*(?:[^<>"]|"[^"]*")*>/gu;

/** In the page for as long as their part is (the condition is not the text's): a plain live region, filled later. */
const ALWAYS_THERE = ["ui-dashboard__said", "ui-page__unsaved"];

const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".vue"))
  .map((file) => ({ file, text: readFileSync(resolve(SRC, file), "utf8") }));

/** Conditional status tags of a template that are not said through the shared region. */
const unsaid = (template: string): string[] =>
  (template.match(TAG) ?? []).filter(
    (tag) =>
      /role="status"/u.test(tag) && /\sv-(?:if|else-if|else)\b/u.test(tag) && !/aria-live="off"/u.test(tag) && !ALWAYS_THERE.some((name) => tag.includes(name)),
  );

/** The texts in the shared live region now. */
const said = (): string[] => [...document.querySelectorAll("[data-ui-announcer] > *")].map((line) => line.textContent);

async function wait(): Promise<void> {
  await flushPromises();
  vi.advanceTimersByTime(200);
  await flushPromises();
}

const global = { plugins: [vuetify()] };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("status lines", () => {
  it("no component has a conditional status line of its own (canary included)", () => {
    expect(unsaid('<p v-if="busy" role="status">x</p>')).toHaveLength(1);
    expect(sources.length).toBeGreaterThan(100);
    expect(sources.flatMap(({ file, text }) => unsaid(text).map((tag) => `${file}: ${tag}`))).toEqual([]);
  });

  it("the region is there first, then it says the line; a new text is said, and it stops when the line goes", async () => {
    const wrapper = mountAttached(UiPasskeyReason, { props: { problem: null, status: null }, slots: { default: () => h("button", "Use") }, global });
    await setProps(wrapper, { status: "waiting" });
    expect(document.querySelectorAll("[data-ui-announcer]")).toHaveLength(1);
    expect(said()).toEqual([]);
    await wait();
    expect(said()).toEqual([wrapper.get("[data-testid=passkey-waiting]").text()]);
    await setProps(wrapper, { status: "cancelled" });
    await wait();
    expect(said()).toEqual([wrapper.get("[data-testid=passkey-cancelled]").text()]);
    await setProps(wrapper, { status: null });
    expect(said()).toEqual([]);
  });

  it("many loading tiles are heard once, and a tile that is ready at once says nothing", async () => {
    const tiles = [1, 2, 3].map((n) => mountAttached(UiStatCard, { props: { label: `Tile ${String(n)}`, value: "1", loading: true }, global }));
    await wait();
    expect(said()).toHaveLength(1);
    for (const tile of tiles) await setProps(tile, { loading: false });
    expect(said()).toEqual([]);
    const fast = mountAttached(UiStatCard, { props: { label: "Fast", value: "1", loading: true }, global });
    await setProps(fast, { loading: false });
    await wait();
    expect(said()).toEqual([]);
  });

  it("UiLoadSection says what loads", async () => {
    mountAttached(UiLoadSection, { props: { pending: true, label: "Load charts" }, global });
    await wait();
    expect(said()).toEqual(["Loading: Load charts"]);
  });
});

describe("an error shown to the user", () => {
  it("UiLoadSection shows the app's words, and the kit's for a technical error, which is logged", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const technical = new TypeError("fetch failed: ECONNREFUSED 10.0.0.1");
    const broken = mountAttached(UiLoadSection, { props: { label: "Charts", error: technical }, global });
    expect(broken.get("[role=alert]").text()).not.toContain("ECONNREFUSED");
    expect(broken.get("[role=alert] p").text()).not.toBe("");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Charts"), technical);
    log.mockClear();
    const told = mountAttached(UiLoadSection, { props: { label: "Charts", error: new UserFacingError("The report is being built.") }, global });
    expect(told.get("[role=alert]").text()).toContain("The report is being built.");
    expect(log).not.toHaveBeenCalled();
  });

  it("UiImportDialog keeps a technical error to the console", async () => {
    vi.useRealTimers();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mountAttached(UiImportDialog, { props: { modelValue: true, name: "import", title: "Import", check: () => Promise.reject(new Error("SyntaxError at 0x1f")), importer: () => Promise.resolve() }, global });
    await flushPromises();
    const input = document.querySelector<HTMLInputElement>("input[type=file]");
    if (input === null) throw new Error("no file input");
    Object.defineProperty(input, "files", { value: [new File(["a"], "a.csv")] });
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await vi.waitFor(() => {
      expect(document.querySelector("[data-testid=import-failure]")).not.toBeNull();
    });
    expect(document.querySelector("[data-testid=import-failure]")?.textContent).not.toContain("0x1f");
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("no component puts the message of a caught error on the screen", () => {
    const raw = sources.filter(({ text }) => /instanceof Error[^\n]*\?[^\n]*\.message\b|String\((?:error|cause|reason)\)/u.test(text)).map(({ file }) => file);
    expect(raw).toEqual([]);
  });
});
