import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, effectScope, h, nextTick, ref, shallowRef } from "vue";
import { VDialog } from "vuetify/components";

import {
  DEFAULT_SHELL_TEXT,
  UiCommandPalette,
  builtinCommands,
  createCommands,
  createRecents,
  createShortcuts,
  filterCommands,
  useCommandPaletteKeys,
  useCommands,
} from "../src";
import type { Command, CommandProvider, CommandRecents } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const noop = (): void => undefined;
const key = (init: KeyboardEventInit, target: EventTarget = document.body): void => {
  target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
};

describe("useCommands registry", () => {
  it("registers commands, replaces the same id, and unregisters when the scope is disposed", () => {
    const registry = createCommands();
    const scope = effectScope();
    scope.run(() => useCommands([{ id: "a", label: "A", run: noop }], registry));
    registry.register({ id: "b", label: "B", run: noop });
    expect(registry.commands.value.map((c) => c.id)).toEqual(["a", "b"]);
    registry.register({ id: "a", label: "A2", run: noop });
    expect(registry.commands.value.map((c) => c.label)).toEqual(["B", "A2"]);
    scope.stop();
    // The replaced "a" was a different object than the scoped one, so the scope removes nothing it does not own.
    expect(registry.commands.value.map((c) => c.id)).toEqual(["b", "a"]);
    const second = effectScope();
    second.run(() => useCommands([{ id: "c", label: "C", run: noop }], registry));
    second.stop();
    expect(registry.commands.value.map((c) => c.id)).toEqual(["b", "a"]);
  });
});

describe("fuzzy match", () => {
  const commands: Command[] = [
    { id: "1", label: "Open settings", run: noop },
    { id: "2", label: "Sign out", keywords: ["logout"], run: noop },
    { id: "3", label: "Go to reports", group: "Navigation", run: noop },
  ];
  it("matches letters in order, ranks exact matches first, and reads keywords", () => {
    expect(filterCommands(commands, "stg").map((c) => c.id)).toEqual(["1"]);
    expect(filterCommands(commands, "logout").map((c) => c.id)).toEqual(["2"]);
    expect(filterCommands(commands, "rpts").map((c) => c.id)).toEqual(["3"]);
    expect(filterCommands(commands, "sett").map((c) => c.id)).toEqual(["1"]);
    expect(filterCommands(commands, "zzz")).toEqual([]);
    expect(filterCommands(commands, "so")).toEqual([]);
  });
});

describe("recent commands", () => {
  it("keeps the newest first, no duplicates, limited, and stores them when given a key", () => {
    const recents = createRecents({ storageKey: "r", limit: 2 });
    recents.remember("a");
    recents.remember("b");
    recents.remember("a");
    recents.remember("c");
    expect(recents.ids.value).toEqual(["c", "a"]);
    expect(createRecents({ storageKey: "r", limit: 2 }).ids.value).toEqual(["c", "a"]);
    const memory = createRecents();
    const stored = localStorage.length;
    memory.remember("x");
    expect(localStorage.length).toBe(stored);
    expect(createRecents({ storageKey: "bad" }).ids.value).toEqual([]);
  });

  it("stores a capped JSON string array per app key", () => {
    const appA = createRecents({ storageKey: "app-a:recents" });
    for (const id of ["1", "2", "3", "4", "5", "6"]) appA.remember(id);
    const appB = createRecents({ storageKey: "app-b:recents" });
    appB.remember("other");
    expect(JSON.parse(localStorage.getItem("app-a:recents") ?? "null")).toEqual(["6", "5", "4", "3", "2"]);
    expect(JSON.parse(localStorage.getItem("app-b:recents") ?? "null")).toEqual(["other"]);
  });
});

describe("UiCommandPalette registry features", () => {
  function mountPalette(commands: readonly Command[], recents?: CommandRecents, opener?: HTMLElement) {
    const open = ref(false);
    mountAttached(
      defineComponent({
        setup: () => () => h(UiCommandPalette, { modelValue: open.value, commands, recents, "onUpdate:modelValue": (v: boolean) => (open.value = v) }),
      }),
      { global: { plugins: [vuetify()] } },
    );
    opener?.focus();
    open.value = true;
    return open;
  }
  const input = (): HTMLInputElement => {
    const found = document.querySelector<HTMLInputElement>(".ui-palette__input");
    if (found === null) throw new Error("palette input missing");
    return found;
  };
  const type = async (value: string): Promise<void> => {
    input().value = value;
    input().dispatchEvent(new Event("input"));
    await nextTick();
  };
  const options = (): (string | undefined)[] => [...document.querySelectorAll(".ui-palette__option .ui-palette__label")].map((el) => el.textContent?.trim());
  const headings = (): (string | undefined)[] => [...document.querySelectorAll(".ui-palette__heading")].map((el) => el.textContent?.trim());

  const sample = (): Command[] => [
    { id: "a", label: "Open reports", group: "Go to", run: noop },
    { id: "b", label: "Open settings", group: "Go to", run: noop },
    { id: "c", label: "Export CSV", group: "Items", run: noop },
    { id: "d", label: "Plain command", run: noop },
  ];

  it("shows group headings with an empty search and a flat ranked list while searching; axe passes", async () => {
    mountPalette(sample());
    await flushPromises();
    expect(headings()).toEqual(["Go to", "Items"]);
    expect(options()).toEqual(["Plain command", "Open reports", "Open settings", "Export CSV"]);
    expect(document.querySelectorAll("[role=group]").length).toBe(3);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    await type("stg");
    expect(headings()).toEqual([]);
    expect(options()).toEqual(["Open settings"]);
  });

  it("reports the query and shows the app's async results unfiltered, after the local matches", async () => {
    const queries: string[] = [];
    const run = vi.fn();
    const open = ref(false);
    const results = ref<Command[]>([]);
    const searching = ref(false);
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(UiCommandPalette, {
            modelValue: open.value,
            commands: sample(),
            results: results.value,
            searching: searching.value,
            onQuery: (query: string) => queries.push(query),
            "onUpdate:modelValue": (v: boolean) => (open.value = v),
          }),
      }),
      { global: { plugins: [vuetify()] } },
    );
    open.value = true;
    await flushPromises();
    results.value = [{ id: "s1", label: "Invoice 42", group: "Search", run }];
    await nextTick();
    expect(options()).not.toContain("Invoice 42");
    await type("open");
    searching.value = true;
    await nextTick();
    expect(queries).toEqual(["", "open"]);
    const status = (): string | undefined => document.querySelector(".ui-palette__status")?.textContent?.trim();
    expect(status()).toBe(DEFAULT_SHELL_TEXT.busy);
    searching.value = false;
    results.value = [
      { id: "a", label: "Open reports", run: noop },
      { id: "s1", label: "Invoice 42", group: "Search", run },
    ];
    await nextTick();
    expect(options()).toEqual(["Open reports", "Open settings", "Invoice 42"]);
    expect(status()).toContain("3");
    key({ key: "End" }, input());
    key({ key: "Enter" }, input());
    expect(run).toHaveBeenCalledOnce();
    expect(open.value).toBe(false);
  });

  it("renders kind labels per result row", async () => {
    mountPalette([
      { id: "a", label: "Open reports", group: "Go to", kind: "Page", run: noop },
      { id: "b", label: "Export CSV", group: "Items", kind: "Action", run: noop },
    ]);
    await flushPromises();
    const kinds = (): (string | undefined)[] => [...document.querySelectorAll(".ui-palette__kind")].map((el) => el.textContent?.trim());
    expect(kinds()).toEqual(["Page", "Action"]);
    await type("export");
    expect(kinds()).toEqual(["Action"]);
  });

  it("fetches from an async provider, aborts stale queries, drops errors and passes axe", async () => {
    const signals: AbortSignal[] = [];
    const resolvers: ((items: Command[]) => void)[] = [];
    const run = vi.fn();
    const provider = (query: string, signal: AbortSignal): Promise<readonly Command[]> => {
      signals.push(signal);
      if (query === "fail") return Promise.reject(new Error("boom"));
      return new Promise((resolve) => {
        resolvers.push(resolve);
      });
    };
    const open = ref(false);
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(UiCommandPalette, {
            modelValue: open.value,
            commands: sample(),
            provider,
            "onUpdate:modelValue": (v: boolean) => (open.value = v),
          }),
      }),
      { global: { plugins: [vuetify()] } },
    );
    open.value = true;
    await flushPromises();
    await type("o");
    const status = (): string | undefined => document.querySelector(".ui-palette__status")?.textContent?.trim();
    expect(status()).toBe(DEFAULT_SHELL_TEXT.busy);
    await type("open");
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);
    // Stale answer from the first query is ignored.
    resolvers[0]?.([{ id: "stale", label: "Stale item", kind: "Item", run: noop }]);
    await flushPromises();
    expect(options()).not.toContain("Stale item");
    // Second answer appears unfiltered after local matches, with duplicate ids dropped.
    resolvers[1]?.([
      { id: "a", label: "Open reports", run: noop },
      { id: "p1", label: "Order 42", kind: "Item", run },
    ]);
    await flushPromises();
    expect(options()).toEqual(["Open reports", "Open settings", "Order 42"]);
    expect([...document.querySelectorAll(".ui-palette__kind")].map((el) => el.textContent?.trim())).toEqual(["Item"]);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    // Changing to another non-empty query clears the previous provider results immediately.
    await type("pending");
    expect(status()).toBe(DEFAULT_SHELL_TEXT.busy);
    expect(options()).not.toContain("Order 42");
    // Rejections clear busy state without throwing.
    await type("fail");
    await flushPromises();
    expect(status()).toBe(DEFAULT_SHELL_TEXT.paletteEmpty);
    // Closing clears provider results and aborts pending requests.
    await type("open");
    open.value = false;
    await nextTick();
    expect(signals[signals.length - 1]?.aborted).toBe(true);
  });

  it("clears busy state and stale results when provider throws synchronously", async () => {
    const provider = (query: string): Promise<readonly Command[]> => {
      if (query === "sync") throw new Error("sync boom");
      return Promise.resolve([{ id: "p1", label: "Order 42", kind: "Item", run: noop }]);
    };
    const open = ref(false);
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(UiCommandPalette, {
            modelValue: open.value,
            commands: sample(),
            provider,
            "onUpdate:modelValue": (v: boolean) => (open.value = v),
          }),
      }),
      { global: { plugins: [vuetify()] } },
    );
    open.value = true;
    await flushPromises();
    const status = (): string | undefined => document.querySelector(".ui-palette__status")?.textContent?.trim();
    await type("ok");
    await flushPromises();
    expect(options()).toContain("Order 42");
    await type("sync");
    await flushPromises();
    expect(options()).not.toContain("Order 42");
    expect(status()).toBe(DEFAULT_SHELL_TEXT.paletteEmpty);
    await type("ok");
    await flushPromises();
    expect(options()).toContain("Order 42");
    expect(status()).toContain("1");
  });

  it("aborts the old provider and runs the new one when provider changes while open", async () => {
    const firstSignals: AbortSignal[] = [];
    const firstResolvers: ((items: Command[]) => void)[] = [];
    const firstProvider: CommandProvider = (_query, signal) => {
      firstSignals.push(signal);
      return new Promise((resolve) => {
        firstResolvers.push(resolve);
      });
    };
    const secondSignals: AbortSignal[] = [];
    const secondResolvers: ((items: Command[]) => void)[] = [];
    const secondProvider: CommandProvider = (_query, signal) => {
      secondSignals.push(signal);
      return new Promise((resolve) => {
        secondResolvers.push(resolve);
      });
    };
    const open = ref(false);
    const provider = ref<CommandProvider | undefined>(firstProvider);
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(UiCommandPalette, {
            modelValue: open.value,
            commands: sample(),
            provider: provider.value,
            "onUpdate:modelValue": (v: boolean) => (open.value = v),
          }),
      }),
      { global: { plugins: [vuetify()] } },
    );
    open.value = true;
    await flushPromises();
    const status = (): string | undefined => document.querySelector(".ui-palette__status")?.textContent?.trim();
    await type("open");
    expect(firstSignals).toHaveLength(1);
    expect(firstSignals[0]?.aborted).toBe(false);
    expect(status()).toBe(DEFAULT_SHELL_TEXT.busy);

    provider.value = secondProvider;
    await nextTick();
    expect(firstSignals[0]?.aborted).toBe(true);
    expect(secondSignals).toHaveLength(1);
    expect(secondSignals[0]?.aborted).toBe(false);
    expect(status()).toBe(DEFAULT_SHELL_TEXT.busy);

    // Late answer from the replaced provider is ignored.
    firstResolvers[0]?.([{ id: "old", label: "Old provider item", run: noop }]);
    await flushPromises();
    expect(options()).not.toContain("Old provider item");

    // New provider answer appears.
    secondResolvers[0]?.([{ id: "new", label: "New provider item", run: noop }]);
    await flushPromises();
    expect(options()).toContain("New provider item");

    // Clearing provider removes its results immediately.
    provider.value = undefined;
    await nextTick();
    expect(options()).toEqual(["Open reports", "Open settings"]);
    expect(status()).toContain("2");
  });

  it("hides a command whose `when` is false and shows it when the state changes", async () => {
    const shown = ref(false);
    mountPalette([...sample(), { id: "e", label: "Clear all", when: () => shown.value, run: noop }]);
    await flushPromises();
    expect(options()).not.toContain("Clear all");
    shown.value = true;
    await nextTick();
    expect(options()).toContain("Clear all");
  });

  it("puts the commands run last first under Recent, and remembers a run command", async () => {
    const recents = createRecents();
    recents.remember("c");
    const run = vi.fn();
    const open = mountPalette([...sample().slice(0, 3), { id: "d", label: "Plain command", run }], recents);
    await flushPromises();
    expect(headings()).toEqual(["Recent", "Go to"]);
    expect(options()).toEqual(["Export CSV", "Plain command", "Open reports", "Open settings"].slice(0, 1).concat(["Plain command", "Open reports", "Open settings"]));
    await type("plain");
    input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await flushPromises();
    expect(run).toHaveBeenCalledTimes(1);
    expect(open.value).toBe(false);
    expect(recents.ids.value).toEqual(["d", "c"]);
  });

  it("runs on Enter the row it shows as active, also when Recent reorders the list", async () => {
    const recents = createRecents();
    recents.remember("c");
    const run = vi.fn();
    mountPalette([...sample().slice(0, 2), { id: "c", label: "Export CSV", group: "Items", run }], recents);
    await flushPromises();
    expect(options()[0]).toBe("Export CSV");
    input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await flushPromises();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("draws a command's icon in its colour, hidden from assistive tech, and keeps the other rows aligned; axe passes", async () => {
    mountPalette([
      { id: "a", label: "Reports", icon: "M4 4h16v16H4z", color: "teal", run: noop },
      { id: "b", label: "No icon", run: noop },
      { id: "c", label: "Icon key, not a path", icon: "reports", run: noop },
    ]);
    await flushPromises();
    const rows = [...document.querySelectorAll(".ui-palette__option")];
    const icon = rows[0]?.querySelector(".ui-palette__icon");
    expect(icon?.getAttribute("data-color")).toBe("teal");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(icon?.querySelector("path")?.getAttribute("d")).toBe("M4 4h16v16H4z");
    expect(rows.slice(1).map((row) => row.querySelector(".ui-palette__icon"))).toEqual([null, null]);
    // The list, not each row, makes room for the icons, so a row without one lines up with the others.
    expect(document.querySelector(".ui-palette__list")?.classList.contains("ui-palette__list--icons")).toBe(true);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("leaves no room for icons when no shown command has one", async () => {
    mountPalette(sample());
    await flushPromises();
    expect(document.querySelector(".ui-palette__list--icons")).toBeNull();
  });

  it("moves End and Home to the last and first row shown, also when the rows are more than the matches", async () => {
    // A store of the app's own may repeat an id: Recent then shows more rows than there are matches.
    const recents: CommandRecents = { ids: shallowRef(["c", "c"]), remember: noop };
    mountPalette(sample(), recents);
    await flushPromises();
    const active = (): number => [...document.querySelectorAll(".ui-palette__option")].findIndex((row) => row.getAttribute("aria-selected") === "true");
    key({ key: "End" }, input());
    await nextTick();
    expect(active()).toBe(document.querySelectorAll(".ui-palette__option").length - 1);
    key({ key: "Home" }, input());
    await nextTick();
    expect(active()).toBe(0);
  });

  it("puts focus in the search field once it has opened", async () => {
    const wrapper = mountAttached(UiCommandPalette, { props: { modelValue: true, commands: sample() }, global: { plugins: [vuetify()] } });
    await flushPromises();
    expect(document.activeElement).not.toBe(input());
    // jsdom runs no transition, so Vuetify's `after-enter` is sent by hand.
    wrapper.findComponent(VDialog).vm.$emit("afterEnter");
    await flushPromises();
    expect(document.activeElement).toBe(input());
  });

  it("gives focus back to the opener once it closes", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    const open = mountPalette(sample(), undefined, opener);
    await flushPromises();
    input().focus();
    expect(document.activeElement).toBe(input());
    open.value = false;
    await flushPromises();
    await new Promise((done) => setTimeout(done, 50));
    expect(document.activeElement).toBe(opener);
  });
});

describe("useCommandPaletteKeys", () => {
  it("opens on Ctrl+K anywhere, and on / only when no field has focus", () => {
    const registry = createShortcuts({ mac: false });
    const open = ref(false);
    mountAttached(
      defineComponent({
        setup() {
          useCommandPaletteKeys(open, registry);
          return () => h("div");
        },
      }),
    );
    const field = document.createElement("input");
    document.body.append(field);
    const handle = (init: KeyboardEventInit, target: HTMLElement): void => {
      const event = new KeyboardEvent("keydown", { cancelable: true, bubbles: true, ...init });
      Object.defineProperty(event, "target", { value: target });
      registry.handle(event);
    };
    handle({ key: "/" }, field);
    expect(open.value).toBe(false);
    handle({ key: "/" }, document.body);
    expect(open.value).toBe(true);
    open.value = false;
    handle({ key: "k", ctrlKey: true }, field);
    expect(open.value).toBe(true);
    expect(registry.shortcuts.value.map((s) => s.label)).toEqual([DEFAULT_SHELL_TEXT.paletteOpen, DEFAULT_SHELL_TEXT.paletteOpen]);
    key({ key: "x" });
  });
});

describe("builtinCommands", () => {
  it("builds go-to, language, theme, About, user panel and report commands from callbacks, with text from the hook", () => {
    const go = vi.fn();
    const setLanguage = vi.fn();
    const setTheme = vi.fn();
    const report = vi.fn();
    const commands = builtinCommands({
      text: { ...DEFAULT_SHELL_TEXT, paletteGoTo: "Open {page}" },
      nav: [
        { id: "g", label: "Main", items: [{ id: "home", label: "Home", to: "/", items: [{ id: "sub", label: "Sub", to: "/sub" }] }] },
        { id: "flat", label: "Flat", to: "/flat" },
      ],
      go,
      languages: { options: [{ code: "de", label: "Deutsch" }], set: setLanguage },
      themes: { options: [{ id: "dark", label: "Dark" }], set: setTheme },
      openAbout: noop,
      openUserPanel: noop,
      reportProblem: report,
    });
    expect(commands.map((c) => c.label)).toEqual(["Open Home", "Open Sub", "Open Flat", "Language: Deutsch", "Theme: Dark", "Open the user panel", "About and version", "Report a problem"]);
    commands[1]?.run();
    expect(go).toHaveBeenCalledWith("/sub", expect.objectContaining({ id: "sub" }));
    commands[3]?.run();
    commands[4]?.run();
    commands[7]?.run();
    expect([setLanguage, setTheme, report].map((fn) => fn.mock.calls.length)).toEqual([1, 1, 1]);
    expect(builtinCommands({ text: DEFAULT_SHELL_TEXT })).toEqual([]);
  });

  it("gives a go-to command the entry's icon and its group's colour", () => {
    const commands = builtinCommands({
      text: DEFAULT_SHELL_TEXT,
      nav: [
        { id: "g", label: "Main", color: "teal", items: [{ id: "home", label: "Home", to: "/", icon: "M1 1h2v2z", items: [{ id: "sub", label: "Sub", to: "/sub" }] }] },
        { id: "flat", label: "Flat", to: "/flat", icon: "M3 3h2v2z" },
      ],
      go: noop,
    });
    expect(commands.map((c) => [c.icon, c.color])).toEqual([
      ["M1 1h2v2z", "teal"],
      [undefined, "teal"],
      ["M3 3h2v2z", undefined],
    ]);
  });
});

describe("palette CSS", () => {
  it("has a 375 px layout and a reduced-motion rule", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/@media \(max-width: 480px\)[^}]*\.ui-palette__option/);
    expect(css).toContain("@media (prefers-reduced-motion: reduce) { .ui-palette__list { scroll-behavior: auto; } .ui-palette__option { transition: none; } }");
  });
});
