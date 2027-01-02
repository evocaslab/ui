import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { VDialog } from "vuetify/components";

import {
  UiBrand,
  UiConfirmDialog,
  UiConfirmHost,
  UiErrorPage,
  UiOfflineBanner,
  UiToastHost,
  UiUpdatePrompt,
  UiVersionInfo,
  UiWhatsNew,
  compareVersions,
  createConfirm,
  createToasts,
  parseChangelog,
  uiShellConfigKey,
  useOnline,
  useUpdateCheck,
  useWhatsNew,
  versionsSince,
} from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const clean = async (): Promise<void> => expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe("UiBrand", () => {
  const logo = () => h("svg", { viewBox: "0 0 4 4" }, [h("rect", { width: 4, height: 4 })]);

  it("shows logo, name and an environment as text", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", env: "staging" }, slots: { logo } });
    expect(brand.text()).toContain("Lab App");
    expect(brand.find(".ui-brand__env").text()).toBe("staging");
    expect(brand.find(".ui-brand__logo").attributes("aria-hidden")).toBe("true");
    await clean();
  });

  it("gives a plain logo the size of logoSize", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", logoSize: "4.5rem" }, slots: { logo } });
    expect(brand.find(".ui-brand__logo").attributes("style")).toContain("--ui-brand-logo-size: 4.5rem");
    await clean();
  });

  it("collapses to the logo while the name and environment stay for assistive tech", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", env: "dev", collapsed: true }, slots: { logo } });
    expect(brand.find(".ui-brand__name").classes()).toContain("ui-sr");
    expect(brand.find(".ui-brand__env").classes()).toContain("ui-sr");
    expect(brand.text()).toContain("Lab App");
    await clean();
  });

  it("shows a tagline after the name and keeps it for assistive tech when collapsed", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", tagline: "Reports" }, slots: { logo } });
    expect(brand.find(".ui-brand__tagline").text()).toBe("Reports");
    expect(brand.find(".ui-brand__tagline").classes()).not.toContain("ui-sr");
    expect(mountAttached(UiBrand, { props: { name: "Lab App" }, slots: { logo } }).find(".ui-brand__tagline").exists()).toBe(false);
    const rail = mountAttached(UiBrand, { props: { name: "Lab App", tagline: "Reports", collapsed: true }, slots: { logo } });
    expect(rail.find(".ui-brand__tagline").classes()).toContain("ui-sr");
    await clean();
  });

  it("lets the name slot draw the name, hidden visually but kept when collapsed", async () => {
    const wordmark = () => h("b", { class: "wordmark" }, "LAB");
    const brand = mountAttached(UiBrand, { props: { name: "Lab App" }, slots: { logo, name: wordmark } });
    expect(brand.find(".ui-brand__name .wordmark").text()).toBe("LAB");
    expect(brand.text()).not.toContain("Lab App");
    const rail = mountAttached(UiBrand, { props: { name: "Lab App", collapsed: true }, slots: { logo, name: wordmark } });
    expect(rail.find(".ui-brand__name").classes()).toContain("ui-sr");
    expect(rail.find(".ui-brand__name .wordmark").exists()).toBe(true);
    await clean();
  });

  it("with the loader off keeps the app's own mark and only sets aria-busy while busy", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", loader: false, busy: true }, slots: { logo } });
    expect(brand.find(".ui-logo-loader").exists()).toBe(false);
    expect(brand.find(".ui-brand__logo svg").exists()).toBe(true);
    expect(brand.find(".ui-brand").attributes("aria-busy")).toBe("true");
    const idle = mountAttached(UiBrand, { props: { name: "Lab App", loader: false }, slots: { logo } });
    expect(idle.find(".ui-brand").attributes("aria-busy")).toBeUndefined();
    await clean();
  });

  it("in wordmark mode shows the logo only and keeps the name as its text alternative", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", tagline: "Reports", env: "dev", wordmark: true }, slots: { logo } });
    expect(brand.find(".ui-brand__name").classes()).toContain("ui-sr");
    expect(brand.find(".ui-brand__name").text()).toBe("Lab App");
    expect(brand.find(".ui-brand__tagline").classes()).toContain("ui-sr");
    expect(brand.find(".ui-brand__env").classes()).not.toContain("ui-sr");
    expect(brand.find(".ui-brand__logo").attributes("style")).toContain("height: 2rem");
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toContain("max-width: min(100%, var(--ui-brand-wordmark-max, 12rem))");
    await clean();
  });

  it("announces a busy wordmark without the square loader", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", wordmark: true, busy: true }, slots: { logo } });
    expect(brand.find(".ui-logo-loader").exists()).toBe(false);
    expect(brand.find(".ui-brand__logo").classes()).toContain("ui-brand__logo--busy");
    expect(brand.find("[role=status]").text()).toContain("Loading");
    await clean();
  });

  it("wraps the logo in the loader while busy", async () => {
    const brand = mountAttached(UiBrand, { props: { name: "Lab App", busy: true }, slots: { logo } });
    await nextTick();
    expect(brand.find("[role=status]").text()).toContain("Loading");
    await clean();
  });

  it("takes its texts from the shell config", async () => {
    const brand = mountAttached(UiBrand, {
      props: { name: "X", busy: true },
      global: { provide: { [uiShellConfigKey as symbol]: { text: { busy: "Завантаження" } } } },
    });
    await nextTick();
    expect(brand.text()).toContain("Завантаження");
  });
});

describe("versions", () => {
  it("orders versions numerically", () => {
    expect(compareVersions("0.10.0", "0.9.0")).toBe(1);
    expect(compareVersions("v1.2", "1.2.0")).toBe(0);
    expect(compareVersions("1.0.0-rc.1", "1.0.1")).toBe(-1);
  });

  it("UiVersionInfo keeps page, server and API apart and says when page and server differ", async () => {
    const info = mountAttached(UiVersionInfo, {
      props: { page: { version: "1.2.0", build: "abc" }, server: { version: "1.3.0", build: "def", date: "2026-11-01" }, api: { version: "7" } },
    });
    expect(info.findAll("dt").map((dt) => dt.text())).toEqual(["This page", "Server", "API"]);
    expect(info.text()).toContain("Differs from the server");
    expect(info.text()).toContain("build def");
    expect(info.find("[data-row=api]").text()).not.toContain("Differs");
    await clean();
  });

  it("UiVersionInfo says when they match, and detects a different build of one version", async () => {
    const same = mountAttached(UiVersionInfo, { props: { page: { version: "1", build: "a" }, server: { version: "1", build: "a" } } });
    expect(same.text()).toContain("Matches the server");
    const build = mountAttached(UiVersionInfo, { props: { page: { version: "1", build: "a" }, server: { version: "1", build: "b" } } });
    expect(build.text()).toContain("Differs from the server");
    const lone = mountAttached(UiVersionInfo, { props: { api: { version: "3" } } });
    expect(lone.text()).not.toContain("server");
  });
});

describe("useUpdateCheck", () => {
  function host(fetchVersion: () => Promise<string | undefined>, extra: { intervalMs?: number; onFocus?: boolean } = {}) {
    let check!: ReturnType<typeof useUpdateCheck>;
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          check = useUpdateCheck({ fetchVersion, current: "1.0.0", ...extra });
          return () => h("div");
        },
      }),
    );
    return { check, wrapper };
  }

  it("polls on the interval and reports an update without reloading", async () => {
    vi.useFakeTimers();
    const fetchVersion = vi.fn<() => Promise<string | undefined>>().mockResolvedValue("1.0.0");
    const { check } = host(fetchVersion, { intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchVersion).toHaveBeenCalledTimes(1);
    expect(check.updateAvailable.value).toBe(false);
    fetchVersion.mockResolvedValue("1.1.0");
    await vi.advanceTimersByTimeAsync(1000);
    expect(check.updateAvailable.value).toBe(true);
    expect(check.latest.value).toBe("1.1.0");
  });

  it("keeps the whole build when the callback returns an object", async () => {
    let check!: ReturnType<typeof useUpdateCheck<{ version: string; commit: string }>>;
    mountAttached(
      defineComponent({
        setup() {
          check = useUpdateCheck({
            fetchBuild: () => Promise.resolve({ version: "1.2.0", commit: "abc123" }),
            current: "1.0.0",
            intervalMs: 0,
          });
          return () => h("div");
        },
      }),
    );
    await check.check();
    expect(check.build.value?.commit).toBe("abc123");
    expect(check.latest.value).toBe("1.2.0");
    expect(check.updateAvailable.value).toBe(true);
  });

  it("checks when the window regains focus, survives a failing callback and stops with the component", async () => {
    const fetchVersion = vi.fn<() => Promise<string | undefined>>().mockRejectedValueOnce(new Error("down")).mockResolvedValue("2.0.0");
    const { check, wrapper } = host(fetchVersion, { intervalMs: 0 });
    window.dispatchEvent(new Event("focus"));
    await flushPromises();
    expect(check.failed.value).toBe(true);
    expect(check.updateAvailable.value).toBe(false);
    window.dispatchEvent(new Event("focus"));
    await flushPromises();
    expect(check.failed.value).toBe(false);
    expect(check.updateAvailable.value).toBe(true);
    wrapper.unmount();
    window.dispatchEvent(new Event("focus"));
    await flushPromises();
    expect(fetchVersion).toHaveBeenCalledTimes(2);
  });

  it("does not listen for focus when told not to, and ignores an unknown answer", async () => {
    const fetchVersion = vi.fn<() => Promise<string | undefined>>().mockResolvedValue(undefined);
    const { check } = host(fetchVersion, { intervalMs: 0, onFocus: false });
    window.dispatchEvent(new Event("focus"));
    await check.check();
    expect(fetchVersion).toHaveBeenCalledTimes(1);
    expect(check.updateAvailable.value).toBe(false);
  });
});

describe("UiUpdatePrompt", () => {
  it("is a status region, says nothing until an update is available, then offers Reload", async () => {
    const prompt = mountAttached(UiUpdatePrompt, { props: { available: false } });
    expect(prompt.find("[role=status]").exists()).toBe(true);
    expect(prompt.text()).toBe("");
    const shown = mountAttached(UiUpdatePrompt, { props: { available: true, version: "1.1.0" } });
    expect(shown.text()).toContain("A new version is available.");
    expect(shown.text()).toContain("Version 1.1.0");
    await clean();
  });

  it("runs beforeReload, then emits reload (and never reloads by itself)", async () => {
    const order: string[] = [];
    const prompt = mountAttached(UiUpdatePrompt, {
      props: { available: true, beforeReload: async () => void order.push("before") },
      attrs: { onReload: () => order.push("reload") },
    });
    await prompt.find("button").trigger("click");
    await flushPromises();
    expect(order).toEqual(["before", "reload"]);
    expect(prompt.emitted("reload")).toHaveLength(1);
  });

  it("shows a Later button only when dismissible, and it emits dismiss without reloading", async () => {
    const plain = mountAttached(UiUpdatePrompt, { props: { available: true } });
    expect(plain.findAll("button")).toHaveLength(1);
    const prompt = mountAttached(UiUpdatePrompt, { props: { available: true, dismissible: true } });
    const buttons = prompt.findAll("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[1]?.text()).toBe("Later");
    await buttons[1]?.trigger("click");
    expect(prompt.emitted("dismiss")).toHaveLength(1);
    expect(prompt.emitted("reload")).toBeUndefined();
    const custom = mountAttached(UiUpdatePrompt, { props: { available: true, dismissible: true, laterLabel: "Пізніше" } });
    expect(custom.findAll("button")[1]?.text()).toBe("Пізніше");
  });
});

const CHANGELOG = `# Changelog

## [Unreleased]

### Added

- Draft entry.

## [0.6.0] - 2026-11-01

### Added

- App shell, navigation: \`UiNav\` with a long
  wrapped line.
- Second.

### Fixed

- A fix.

## [0.5.0] - 2026-10-30

### Added

- Old.
`;

describe("parseChangelog and what's new", () => {
  it("reads versions, dates, sections and wrapped bullets", () => {
    const versions = parseChangelog(CHANGELOG);
    expect(versions.map((v) => v.version)).toEqual(["Unreleased", "0.6.0", "0.5.0"]);
    expect(versions[0]?.unreleased).toBe(true);
    expect(versions[1]?.date).toBe("2026-11-01");
    expect(versions[1]?.sections.map((s) => s.title)).toEqual(["Added", "Fixed"]);
    expect(versions[1]?.sections[0]?.items).toEqual(["App shell, navigation: `UiNav` with a long wrapped line.", "Second."]);
  });

  it("trims a section title and does not stall on a long run of spaces in it", () => {
    const gap = " ".repeat(100_000);
    const versions = parseChangelog(`## [1.0.0]\n\n###   Added${gap}\n- One.\n\n### A${gap}B\n- Two.\n`);
    expect(versions[0]?.sections.map((s) => s.title)).toEqual(["Added", `A${gap}B`]);
  });

  it("lists released versions after the last seen, newest first, never the unreleased block", () => {
    const versions = parseChangelog(CHANGELOG);
    expect(versionsSince(versions, "0.4.0", "0.6.0").map((v) => v.version)).toEqual(["0.6.0", "0.5.0"]);
    expect(versionsSince(versions, "0.5.0", "0.6.0").map((v) => v.version)).toEqual(["0.6.0"]);
    expect(versionsSince(versions, "0.6.0", "0.6.0")).toEqual([]);
    expect(versionsSince(versions, "0.4.0", "0.5.0").map((v) => v.version)).toEqual(["0.5.0"]);
  });

  it("remembers the last seen version, shows nothing to a first-time browser and survives broken storage", () => {
    const storage = memoryStorage();
    const versions = parseChangelog(CHANGELOG);
    const first = useWhatsNew({ versions, current: "0.6.0", storage, storageKey: "t" });
    expect(first.entries.value).toEqual([]);
    expect(storage.data.get("ui.whatsnew.v1.t")).toBe('"0.6.0"');
    storage.data.set("ui.whatsnew.v1.t", '"0.5.0"');
    const later = useWhatsNew({ versions, current: "0.6.0", storage, storageKey: "t" });
    expect(later.entries.value.map((v) => v.version)).toEqual(["0.6.0"]);
    later.markSeen();
    expect(later.entries.value).toEqual([]);
    expect(storage.data.get("ui.whatsnew.v1.t")).toBe('"0.6.0"');
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(() => useWhatsNew({ versions, current: "0.6.0", storage: broken, lastSeen: "0.4.0" }).markSeen()).not.toThrow();
  });

  it("UiWhatsNew lists the news, passes axe and marks them seen on Got it", async () => {
    const storage = memoryStorage();
    const news = mountAttached(UiWhatsNew, { props: { versions: parseChangelog(CHANGELOG), current: "0.6.0", lastSeen: "0.5.0", storage, storageKey: "c" } });
    expect(news.text()).toContain("Version 0.6.0");
    expect(news.text()).toContain("A fix.");
    expect(news.text()).not.toContain("Old.");
    await clean();
    await news.find("button").trigger("click");
    expect(news.emitted("seen")?.[0]).toEqual(["0.6.0"]);
    expect(storage.data.get("ui.whatsnew.v1.c")).toBe('"0.6.0"');
    expect(news.find("section").exists()).toBe(false);
  });
});

describe("confirm", () => {
  function mountHost(confirm = createConfirm()) {
    const wrapper = mountAttached(UiConfirmHost, { props: { confirm }, global: { plugins: [vuetify()] } });
    return { confirm, wrapper };
  }
  const button = (id: string) => document.querySelector<HTMLButtonElement>(`[data-testid=${id}]`);

  it("resolves true on confirm and false on cancel, naming the target", async () => {
    const { confirm } = mountHost();
    const yes = confirm.confirm({ title: "Delete report?", message: "This cannot be undone.", target: "Report 12", confirmLabel: "Delete", destructive: true });
    await flushPromises();
    expect(document.body.textContent).toContain("Delete report?");
    expect(document.body.textContent).toContain("Report 12");
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    const describedBy = (dialog?.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean);
    expect(describedBy).toHaveLength(2);
    expect(describedBy.map((id) => document.getElementById(id)?.textContent?.trim())).toEqual(["This cannot be undone.", "Report 12"]);
    expect(button("confirm-ok")?.getAttribute("aria-label")).toBe("Delete Report 12");
    button("confirm-ok")?.click();
    expect(await yes).toBe(true);
    await flushPromises();
    const no = confirm.confirm({ title: "Again?" });
    await flushPromises();
    button("confirm-cancel")?.click();
    expect(await no).toBe(false);
  });

  it("Enter submits the form (confirms) and a new question counts the unanswered one as no", async () => {
    const { confirm } = mountHost();
    const first = confirm.confirm({ title: "One" });
    await flushPromises();
    const second = confirm.confirm({ title: "Two" });
    expect(await first).toBe(false);
    await flushPromises();
    document.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(await second).toBe(true);
  });

  it("Esc cancels", async () => {
    const { confirm } = mountHost();
    const answer = confirm.confirm({ title: "Esc?" });
    await flushPromises();
    document.querySelector(".v-overlay__content")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await flushPromises();
    expect(await answer).toBe(false);
  });

  it("focuses Cancel for a destructive question and the confirm button otherwise, and passes axe", async () => {
    const open = ref(true);
    const destructive = ref(true);
    const wrapper = mountAttached(
      defineComponent({ setup: () => () => h(UiConfirmDialog, { modelValue: open.value, destructive: destructive.value, title: "Sure?", target: "Item", "onUpdate:modelValue": (v: boolean) => (open.value = v) }) }),
      { global: { plugins: [vuetify()] } },
    );
    await flushPromises();
    expect(button("confirm-cancel")?.hasAttribute("data-autofocus")).toBe(true);
    expect(button("confirm-ok")?.hasAttribute("data-autofocus")).toBe(false);
    const dialog = wrapper.findComponent(VDialog);
    dialog.vm.$emit("afterEnter"); // jsdom stubs transitions
    await flushPromises();
    expect(document.activeElement).toBe(button("confirm-cancel"));
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    destructive.value = false;
    await nextTick();
    dialog.vm.$emit("afterEnter");
    await flushPromises();
    expect(document.activeElement).toBe(button("confirm-ok"));
  });
});

describe("UiConfirmDialog work, fields and keys", () => {
  const button = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid=${id}]`);

  function mountDialog(props: Record<string, unknown>, slot?: () => ReturnType<typeof h>) {
    const open = ref(true);
    const events: string[] = [];
    mountAttached(
      defineComponent({
        setup: () => () =>
          h(
            UiConfirmDialog,
            { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), onConfirm: () => events.push("confirm"), onCancel: () => events.push("cancel"), ...props },
            slot === undefined ? undefined : { default: slot },
          ),
      }),
      { global: { plugins: [vuetify()] } },
    );
    return { open, events };
  }

  it("busy disables the buttons and blocks every way to close", async () => {
    const { open, events } = mountDialog({ busy: true, title: "Work" });
    await flushPromises();
    expect(button("confirm-cancel")?.hasAttribute("disabled")).toBe(true);
    expect(button("confirm-ok")?.className).toContain("v-btn--loading");
    document.querySelector(".v-overlay__content")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    document.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
    expect(open.value).toBe(true);
    expect(events).toEqual([]);
  });

  it("shows the error, subtitle and icons; fields go in the slot", async () => {
    mountDialog({ error: "Server said no", subtitle: "Cannot be undone", icon: "mdi-delete", confirmIcon: "mdi-check", closeOnConfirm: false }, () => h("input", { "data-testid": "reason" }));
    await flushPromises();
    expect(document.querySelector("[data-testid=confirm-error]")?.textContent).toContain("Server said no");
    expect(document.querySelector("[data-testid=confirm-error]")?.getAttribute("role")).toBe("alert");
    expect(document.body.textContent).toContain("Cannot be undone");
    expect(document.querySelector("[data-testid=dialog-icon]")?.className).toContain("mdi-delete");
    expect(document.querySelector("[data-testid=confirm-ok] .mdi-check")).not.toBeNull();
    expect(document.querySelector("form [data-testid=reason]")).not.toBeNull();
  });

  it("Ctrl+Enter confirms from a field; closeOnConfirm false keeps it open", async () => {
    const { open, events } = mountDialog({ closeOnConfirm: false }, () => h("textarea", { "data-testid": "note" }));
    await flushPromises();
    document.querySelector("[data-testid=note]")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true }));
    await flushPromises();
    expect(events).toEqual(["confirm"]);
    expect(open.value).toBe(true);
  });

  describe("guard", () => {
    it("keeps the dialog open and emits nothing while the guard says no, then cancels when it says yes", async () => {
      const answers = [false, true];
      const { open, events } = mountDialog({ guard: () => Promise.resolve(answers.shift() ?? true) });
      await flushPromises();
      button("confirm-cancel")?.click();
      await flushPromises();
      expect(open.value).toBe(true);
      expect(events).toEqual([]);
      button("confirm-cancel")?.click();
      await flushPromises();
      expect(open.value).toBe(false);
      expect(events).toEqual(["cancel"]);
    });

    it("does not ask the guard to confirm", async () => {
      const guard = vi.fn(() => false);
      const { events } = mountDialog({ guard });
      await flushPromises();
      document.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true }));
      await flushPromises();
      expect(guard).not.toHaveBeenCalled();
      expect(events).toEqual(["confirm"]);
    });
  });

  describe("confirmValue", () => {
    const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>("[data-testid=confirm-value] input") as HTMLInputElement;
    const type = async (text: string): Promise<void> => {
      field().value = text;
      field().dispatchEvent(new Event("input", { bubbles: true }));
      await flushPromises();
    };
    const enter = (): void => {
      document.querySelector("form")?.dispatchEvent(new Event("submit", { cancelable: true })); // what Enter in the field does
    };
    const ctrlEnter = (): void => {
      field().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true }));
    };

    it("has no field and an enabled button without it", async () => {
      mountDialog({});
      await flushPromises();
      expect(document.querySelector("[data-testid=confirm-value]")).toBeNull();
      expect(button("confirm-ok")?.hasAttribute("disabled")).toBe(false);
    });

    it("keeps confirm disabled until the trimmed text equals the value exactly, with a localisable label", async () => {
      const { open, events } = mountDialog({ confirmValue: "Ann@Example.com", title: "Delete" });
      await flushPromises();
      expect(document.body.textContent).toContain("Type the text shown to confirm");
      expect(button("confirm-ok")?.hasAttribute("disabled")).toBe(true);
      await type("ann@example.com");
      expect(button("confirm-ok")?.hasAttribute("disabled")).toBe(true);
      enter();
      ctrlEnter();
      await flushPromises();
      expect(events).toEqual([]);
      expect(open.value).toBe(true);
      await type("  Ann@Example.com ");
      expect(button("confirm-ok")?.hasAttribute("disabled")).toBe(false);
      enter();
      await flushPromises();
      expect(events).toEqual(["confirm"]);
      expect(open.value).toBe(false);
    });

    it("uses confirmValueLabel and clears the field when the dialog opens again", async () => {
      const { open } = mountDialog({ confirmValue: "yes", confirmValueLabel: "Type yes" });
      await flushPromises();
      expect(document.body.textContent).toContain("Type yes");
      await type("yes");
      expect(button("confirm-ok")?.hasAttribute("disabled")).toBe(false);
      open.value = false;
      await flushPromises();
      open.value = true;
      await flushPromises();
      expect(field().value).toBe("");
      expect(button("confirm-ok")?.hasAttribute("disabled")).toBe(true);
      expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    });
  });

  it("a plain confirm still closes", async () => {
    const { open, events } = mountDialog({});
    await flushPromises();
    button("confirm-ok")?.click();
    await flushPromises();
    expect(events).toEqual(["confirm"]);
    expect(open.value).toBe(false);
  });
});

describe("toasts", () => {
  beforeEach(() => vi.useFakeTimers());

  it("auto-dismisses all but errors, which stay until closed", () => {
    const toasts = createToasts({ durationMs: 1000 });
    toasts.push({ message: "Saved", kind: "success" });
    toasts.push({ message: "Broke", kind: "error" });
    vi.advanceTimersByTime(1500);
    expect(toasts.toasts.map((t) => t.message)).toEqual(["Broke"]);
    toasts.dismiss(toasts.toasts[0]?.id ?? -1);
    expect(toasts.toasts).toEqual([]);
  });

  it("counts identical pushes instead of stacking them, and restarts the clock", () => {
    const toasts = createToasts({ durationMs: 1000 });
    const id = toasts.push({ message: "Saved" });
    vi.advanceTimersByTime(800);
    expect(toasts.push({ message: "Saved" })).toBe(id);
    vi.advanceTimersByTime(800);
    expect(toasts.toasts).toHaveLength(1);
    expect(toasts.toasts[0]?.count).toBe(2);
    vi.advanceTimersByTime(300);
    expect(toasts.toasts).toEqual([]);
    toasts.push({ message: "Saved", kind: "warning" });
    toasts.push({ message: "Saved", kind: "info" });
    expect(toasts.toasts).toHaveLength(2);
  });

  it("pushUndo: an Undo button that runs once and closes the toast; it stays 10 s", () => {
    const toasts = createToasts({ durationMs: 1000 });
    const undo = vi.fn();
    const id = toasts.pushUndo("Milk deleted", undo);
    vi.advanceTimersByTime(9000);
    expect(toasts.toasts).toHaveLength(1);
    const action = toasts.toasts[0]?.actions[0];
    expect(action?.label).toBe("Undo");
    if (action === undefined) throw new Error("no action");
    toasts.act(id, action);
    toasts.act(id, action);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(toasts.toasts).toEqual([]);
    toasts.pushUndo("Weg", undo, { label: "Скасувати" });
    expect(toasts.toasts[0]?.actions[0]?.label).toBe("Скасувати");
    vi.advanceTimersByTime(10_000);
    expect(toasts.toasts).toEqual([]);
  });

  it("history: keeps closed toasts, counts repeats, is capped and clearable", () => {
    const toasts = createToasts({ durationMs: 1000, historyMax: 2 });
    toasts.push({ message: "a" });
    toasts.push({ message: "a" });
    vi.advanceTimersByTime(2000);
    expect(toasts.toasts).toEqual([]);
    expect(toasts.history.map((r) => [r.message, r.count])).toEqual([["a", 2]]);
    toasts.push({ message: "b", kind: "error" });
    toasts.push({ message: "c" });
    expect(toasts.history.map((r) => r.message)).toEqual(["b", "c"]);
    toasts.clearHistory();
    expect(toasts.history).toEqual([]);
  });

  it("keeps at most max toasts, dropping the oldest non-error first", () => {
    const toasts = createToasts({ max: 2 });
    toasts.push({ message: "bad", kind: "error" });
    toasts.push({ message: "a" });
    toasts.push({ message: "b" });
    expect(toasts.toasts.map((t) => t.message)).toEqual(["bad", "b"]);
  });

  it("pauses the clock and resumes with the time left", () => {
    const toasts = createToasts({ durationMs: 1000 });
    const id = toasts.push({ message: "Hold" });
    vi.advanceTimersByTime(600);
    toasts.pause(id);
    vi.advanceTimersByTime(5000);
    expect(toasts.toasts).toHaveLength(1);
    toasts.resume(id);
    vi.advanceTimersByTime(399);
    expect(toasts.toasts).toHaveLength(1);
    vi.advanceTimersByTime(2);
    expect(toasts.toasts).toEqual([]);
    toasts.push({ message: "x", durationMs: 0 });
    vi.advanceTimersByTime(60_000);
    expect(toasts.toasts).toHaveLength(1);
    toasts.clear();
    expect(toasts.toasts).toEqual([]);
  });

  it("an identical push to a paused toast refills its time but does not start the clock", () => {
    const toasts = createToasts({ durationMs: 1000 });
    const id = toasts.push({ message: "Hold" });
    vi.advanceTimersByTime(500);
    toasts.pause(id);
    toasts.push({ message: "Hold" });
    vi.advanceTimersByTime(5000);
    expect(toasts.toasts).toHaveLength(1);
    toasts.resume(id);
    vi.advanceTimersByTime(999);
    expect(toasts.toasts).toHaveLength(1);
    vi.advanceTimersByTime(2);
    expect(toasts.toasts).toEqual([]);
  });

  it("UiToastHost: the pointer leaving does not resume the clock while focus is on the toast", async () => {
    const toasts = createToasts({ durationMs: 1000 });
    const host = mountAttached(UiToastHost, { props: { toasts } });
    toasts.push({ message: "Saved", kind: "success" });
    await nextTick();
    const item = host.find("[role=status] li");
    await item.trigger("mouseenter");
    host.get<HTMLButtonElement>("[role=status] li button").element.focus();
    await item.trigger("focusin");
    await item.trigger("mouseleave");
    vi.advanceTimersByTime(5000);
    await nextTick();
    expect(host.find("[role=status] li").exists()).toBe(true);
    (host.find("[role=status] li button").element as HTMLButtonElement).blur();
    await item.trigger("focusout");
    vi.advanceTimersByTime(1100);
    await nextTick();
    expect(host.find("[role=status] li").exists()).toBe(false);
  });

  it("UiToastHost: closing a focused toast moves focus to the next control, not to the page body", async () => {
    const toasts = createToasts({ durationMs: 1000 });
    const host = mountAttached(UiToastHost, { props: { toasts } });
    const after = document.createElement("button");
    after.id = "after-toasts";
    document.body.append(after);
    toasts.push({ message: "Saved", kind: "success" });
    await nextTick();
    const close = host.find("[role=status] li button").element as HTMLButtonElement;
    close.focus();
    close.click();
    await nextTick();
    expect(toasts.toasts).toEqual([]);
    expect(document.activeElement?.id).toBe("after-toasts");
    after.remove();
  });

  it("UiToastHost: errors in the alert region, others in the status region, labelled close buttons, pause on hover", async () => {
    const toasts = createToasts({ durationMs: 1000 });
    const host = mountAttached(UiToastHost, { props: { toasts } });
    expect(host.find("[role=status]").exists()).toBe(true);
    expect(host.find("[role=alert]").exists()).toBe(true);
    toasts.push({ message: "Saved", kind: "success" });
    toasts.push({ message: "Failed", kind: "error" });
    toasts.push({ message: "Failed", kind: "error" });
    await nextTick();
    expect(host.find("[role=status]").text()).toContain("Success:");
    expect(host.find("[role=alert]").text()).toContain("Error:");
    expect(host.find("[role=alert]").text()).toContain("repeated 2 times");
    const close = host.findAll("button").map((b) => b.attributes("aria-label"));
    expect(close).toEqual(["Close notification: Saved", "Close notification: Failed"]);
    const item = host.find("[role=status] li");
    await item.trigger("mouseenter");
    vi.advanceTimersByTime(5000);
    await nextTick();
    expect(host.find("[role=status] li").exists()).toBe(true);
    await item.trigger("focusin");
    await item.trigger("mouseleave");
    await item.trigger("focusout");
    vi.advanceTimersByTime(1100);
    await nextTick();
    expect(host.find("[role=status] li").exists()).toBe(false);
    await host.find("[role=alert] button").trigger("click");
    expect(toasts.toasts).toEqual([]);
  });

  it("a toast with actions shows a button per action; a click runs it once and closes the toast", async () => {
    const toasts = createToasts({ durationMs: 1000 });
    const host = mountAttached(UiToastHost, { props: { toasts } });
    const undo = vi.fn();
    const spoiled = vi.fn();
    toasts.push({ message: "Deleted", actions: [{ label: "It spoiled", run: spoiled }, { label: "Undo", run: undo }] });
    // A toast with actions stands for its own callbacks: an identical push is a second toast, not a count.
    toasts.push({ message: "Deleted", actions: [{ label: "Undo", run: undo }] });
    await nextTick();
    expect(toasts.toasts).toHaveLength(2);
    const first = host.findAll("[role=status] li")[0];
    const labels = first?.findAll("button").map((b) => b.text());
    expect(labels).toEqual(["It spoiled", "Undo", "×"]);
    await first?.findAll("button")[1]?.trigger("click");
    expect(undo).toHaveBeenCalledTimes(1);
    expect(spoiled).not.toHaveBeenCalled();
    expect(toasts.toasts).toHaveLength(1);
    vi.advanceTimersByTime(1100);
    expect(toasts.toasts).toEqual([]);
  });

  it("UiToastHost passes axe with every kind on screen", async () => {
    vi.useRealTimers();
    const toasts = createToasts();
    mountAttached(UiToastHost, { props: { toasts } });
    for (const kind of ["info", "success", "warning", "error"] as const) toasts.push({ message: `A ${kind}`, kind });
    await nextTick();
    await clean();
  });

  it("UiToastHost uses the shared queue by default", async () => {
    const { useToasts } = await import("../src");
    const host = mountAttached(UiToastHost);
    useToasts().push({ message: "Shared" });
    await nextTick();
    expect(host.text()).toContain("Shared");
    useToasts().clear();
  });

  it("respects reduced motion in its CSS", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.ui-toast \{ animation: none/);
  });
});

describe("online state and error pages", () => {
  function setOnLine(value: boolean): void {
    Object.defineProperty(navigator, "onLine", { value, configurable: true });
  }
  afterEach(() => setOnLine(true));

  it("useOnline follows the online and offline events and stops listening with its scope", async () => {
    setOnLine(true);
    let online!: ReturnType<typeof useOnline>;
    const wrapper = mountAttached(defineComponent({ setup() { online = useOnline(); return () => h("div"); } }));
    expect(online.value).toBe(true);
    window.dispatchEvent(new Event("offline"));
    expect(online.value).toBe(false);
    window.dispatchEvent(new Event("online"));
    expect(online.value).toBe(true);
    wrapper.unmount();
    window.dispatchEvent(new Event("offline"));
    expect(online.value).toBe(true);
  });

  it("UiOfflineBanner appears while offline inside an always-present status region", async () => {
    setOnLine(true);
    const banner = mountAttached(UiOfflineBanner);
    expect(banner.find("[role=status]").exists()).toBe(true);
    expect(banner.text()).toBe("");
    window.dispatchEvent(new Event("offline"));
    await nextTick();
    expect(banner.text()).toContain("You are offline.");
    await clean();
    window.dispatchEvent(new Event("online"));
    await nextTick();
    expect(banner.text()).toBe("");
    expect(mountAttached(UiOfflineBanner, { props: { online: false } }).text()).toContain("offline");
  });

  it.each([
    ["not-found", "Page not found", ["Go to the home page"]],
    ["offline", "You are offline", ["Try again"]],
    ["error", "Something went wrong", ["Try again", "Go to the home page"]],
    ["forbidden", "No access", ["Go to the home page"]],
  ] as const)("UiErrorPage %s", async (kind, title, buttons) => {
    const page = mountAttached(UiErrorPage, { props: { kind } });
    expect(page.find("h1").text()).toBe(title);
    expect(page.findAll("button").map((b) => b.text())).toEqual(buttons);
    await clean();
  });

  it("UiErrorPage emits retry and home, takes custom actions, text and heading level", async () => {
    const page = mountAttached(UiErrorPage, {
      props: { kind: "error", title: "Custom", text: "Words", headingLevel: 2 },
      slots: { actions: () => h("a", { href: "/support" }, "Contact support") },
    });
    expect(page.find("h2").text()).toBe("Custom");
    expect(page.text()).toContain("Words");
    expect(page.text()).toContain("Contact support");
    const [retry, home] = page.findAll("button");
    await retry?.trigger("click");
    await home?.trigger("click");
    expect(page.emitted("retry")).toHaveLength(1);
    expect(page.emitted("home")).toHaveLength(1);
    const only = mountAttached(UiErrorPage, { props: { kind: "error", actions: [] } });
    expect(only.findAll("button")).toHaveLength(0);
  });
});
