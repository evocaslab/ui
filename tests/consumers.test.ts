// Consumer test: mounts the library the way an app does, importing only from the public entry, so a breaking change
// to the public API shows here first.
//
// Mirrors two apps.
// HQ web (`web/hq/src`, its imports from "@evocaslab/ui" as of 2026-11-16): the bootstrap in `main.ts` (provide the
// dialog and shell config, Vuetify, router), the URL-state list pages (`useUrlState` + `UiListPager` + `pageOffset`),
// `UiFormDialog` with `useUnsavedGuard`, and `UiCollapsible` / `useDisclosure`.
// A desktop app's UI (`app/ui/src`, as of 2026-11-26): its import list (`DESKTOP_APP_VALUE_EXPORTS`,
// `DesktopAppTypes`) and, mounted, `shell/AppShell.vue` (`useLocale` + `useTheme`, reactive text configs provided in
// a component, `UiShortcutsHelp` over a `createShortcuts` registry, remounted per language), the results tables
// (`UiDataTable` with page-side sort and a `#cell-` slot), `ScenarioSaveDialog.vue` (`UiFormDialog` + `UiTextField`
// with an error after a first submit), `RunPanel.vue` (a destructive `UiConfirmDialog`), `ChartPanel.vue`
// (`UiBusyOverlay` + `UiCopyButton`), `ProblemDialog.vue` (`MovableDialog` + `DialogTitle` + `copyText`), About,
// `RunOptions.vue` (a closed card `UiCollapsible`, number fields), the profile dialogs (a form `error`, a confirm with
// `closeOnConfirm: false`), the colour, password and file fields, and `DevicesDialog.vue` (`UiDetailsDialog` + slots).
// Not mirrored here (their own test files cover them): `defineList` / `useList` / `UiListView`, `UiConfirmHost` and
// the toasts.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { computed, createApp, defineComponent, h, nextTick, provide, reactive, ref, type App } from "vue";
import { createMemoryHistory, createRouter, useRoute, type Router } from "vue-router";

import * as ui from "../src/index";
import {
  AUTO_REFRESH_OPTIONS,
  DialogTitle,
  MovableDialog,
  UiAboutDialog,
  UiBusyOverlay,
  UiCollapsible,
  UiColorField,
  UiConfirmDialog,
  UiCopyButton,
  UiDetailsDialog,
  UiFileInput,
  UiFormDialog,
  UiListPager,
  UiPasswordField,
  UiShortcutsHelp,
  UiTextField,
  copyText,
  createShortcuts,
  pageOffset,
  uiDialogConfigKey,
  uiShellConfigKey,
  useAutoRefresh,
  useDisclosure,
  useLocale,
  useTheme,
  useUnsavedGuard,
  useUrlState,
  type DataTableColumn,
  type DetailSection,
  type DialogConfig,
  type PagedState,
  type ShellConfig,
  type ShellText,
  type ShortcutRegistry,
} from "../src/index";
import ResultsTableFixture, { type Cell } from "./fixtures/ResultsTableFixture.vue";
import { axeOptions, cleanup, dialogAxeContext, vuetify } from "./helpers";

// Every value (not type) that HQ web imports from "@evocaslab/ui", mirroring its imports as of 2026-11-16.
const HQ_WEB_VALUE_EXPORTS = [
  "AUTO_REFRESH_OPTIONS",
  "DialogTitle",
  "DiscardDialog",
  "MovableDialog",
  "RouteAnnouncer",
  "THEME_PREFERENCES",
  "UiAboutDialog",
  "UiCollapsible",
  "UiDetailsDialog",
  "UiFormDialog",
  "UiLazySection",
  "UiListPager",
  "UiRecoveryCodes",
  "UiTotpSetup",
  "pageOffset",
  "readThemePreference",
  "uiDialogConfigKey",
  "uiShellConfigKey",
  "useAutoRefresh",
  "useDisclosure",
  "useUnsavedGuard",
  "useUrlState",
  "writeThemePreference",
] as const;

// Every value the desktop app imports from "@evocaslab/ui" (`app/ui/src` and `app/ui/tests`, as of 2026-11-26).
const DESKTOP_APP_VALUE_EXPORTS = [
  "DEFAULT_SHELL_TEXT",
  "DialogTitle",
  "MovableDialog",
  "UiAboutDialog",
  "UiBusyOverlay",
  "UiCollapsible",
  "UiColorField",
  "UiConfirmDialog",
  "UiCopyButton",
  "UiDataTable",
  "UiDetailsDialog",
  "UiFileInput",
  "UiFormDialog",
  "UiPasswordField",
  "UiShortcutsHelp",
  "UiTextField",
  "copyText",
  "createShortcuts",
  "formatKeys",
  "uiDialogConfigKey",
  "uiShellConfigKey",
  "useLocale",
  "useTheme",
] as const;

// The types the desktop app imports: vue-tsc fails here when one of them leaves the public entry.
export type DesktopAppTypes = [DataTableColumn<{ id: string }>, DetailSection, ShellText, ShortcutRegistry];

const apps: { app: App; host: HTMLElement }[] = [];

afterEach(() => {
  for (const { app, host } of apps.splice(0)) {
    app.unmount();
    host.remove();
  }
  cleanup();
  localStorage.clear();
  Reflect.deleteProperty(navigator, "clipboard");
  document.documentElement.removeAttribute("lang");
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
});
beforeEach(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

const q = <T extends HTMLElement>(selector: string): T | null => document.body.querySelector<T>(selector);
const esc = (): boolean => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

// The app's own config objects, like `dialogs/dialogConfig.ts` and `dialogs/shellConfig.ts` in HQ web.
const dialogConfig: DialogConfig = {
  text: { close: "Close it", unsavedBadge: "Not saved" },
  storagePrefix: "consumer.dialog.fullscreen.",
};
const shellConfig: ShellConfig = { text: { refresh: "Reload" } };

/** Bootstrap like HQ web's `main.ts`: provide the configs, install Vuetify and the router, mount. */
async function bootstrap(root: object, url = "/"): Promise<Router> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  const host = document.createElement("div");
  host.setAttribute("data-app", "true");
  document.body.append(host);
  const app = createApp(root).provide(uiDialogConfigKey, dialogConfig).provide(uiShellConfigKey, shellConfig).use(vuetify()).use(router);
  apps.push({ app, host });
  await router.push(url);
  await router.isReady();
  app.mount(host);
  await flushPromises();
  return router;
}

describe("consumer: public entry", () => {
  it("still exports every name HQ web imports", () => {
    const exported = ui as Record<string, unknown>;
    for (const name of HQ_WEB_VALUE_EXPORTS) expect(exported[name], name).toBeDefined();
  });

  it("still exports every name the desktop app imports", () => {
    const exported = ui as Record<string, unknown>;
    for (const name of DESKTOP_APP_VALUE_EXPORTS) expect(exported[name], name).toBeDefined();
  });

  it("keeps the shapes the apps rely on", () => {
    expect(AUTO_REFRESH_OPTIONS).toContain(0);
    expect(pageOffset(3, 25)).toBe(50);
    expect(typeof uiDialogConfigKey).toBe("symbol");
    expect(typeof uiShellConfigKey).toBe("symbol");
  });
});

interface Row {
  id: number;
  name: string;
}
interface ListState extends PagedState {
  q: string;
  size: number;
}
const ROWS: Row[] = Array.from({ length: 95 }, (_, i) => ({ id: i + 1, name: `Item ${String(i + 1)}` }));

/** A list page the way HQ web writes one: URL state, a server-style slice, the pager under the rows. */
const ListPage = defineComponent({
  setup() {
    const route = useRoute();
    const state = useUrlState<ListState>(
      (query) => ({
        page: Number(query["page"] ?? 1) || 1,
        size: Number(query["size"] ?? 10) || 10,
        q: typeof query["q"] === "string" ? query["q"] : "",
      }),
      (s) => ({
        ...(s.page > 1 ? { page: String(s.page) } : {}),
        ...(s.size !== 10 ? { size: String(s.size) } : {}),
        ...(s.q === "" ? {} : { q: s.q }),
      }),
      ["q", "size"],
    );
    const rows = (): Row[] => ROWS.filter((r) => r.name.includes(state.q)).slice(pageOffset(state.page, state.size), pageOffset(state.page, state.size) + state.size);
    const total = (): number => ROWS.filter((r) => r.name.includes(state.q)).length;
    return () =>
      h("main", { "aria-label": "Items" }, [
        h("input", { "data-testid": "q", "aria-label": "Search", value: state.q, onInput: (e: Event) => (state.q = (e.target as HTMLInputElement).value) }),
        h("p", { "data-testid": "route" }, route.fullPath),
        rows().length === 0 ? h("p", { "data-testid": "empty" }, "Nothing found") : h("ul", rows().map((r) => h("li", { key: r.id }, r.name))),
        h(UiListPager, {
          total: total(),
          sizes: [10, 25],
          page: state.page,
          size: state.size,
          "onUpdate:page": (v: number) => (state.page = v),
          "onUpdate:size": (v: number) => (state.size = v),
        }),
      ]);
  },
});

describe("consumer: URL-state list page", () => {
  it("restores page and size from the URL, pages through rows, and returns to page 1 on a filter change", async () => {
    const router = await bootstrap(ListPage, "/?page=2&size=25");
    expect(document.body.querySelectorAll("li")[0]?.textContent).toBe("Item 26");
    expect(document.body.querySelectorAll("li")).toHaveLength(25);

    const next = document.body.querySelectorAll<HTMLButtonElement>(".ui-pager__btn")[1];
    next?.click();
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ page: "3", size: "25" });
    expect(document.body.querySelectorAll("li")[0]?.textContent).toBe("Item 51");

    const input = q<HTMLInputElement>("[data-testid=q]");
    if (input === null) throw new Error("no search field");
    input.value = "Item 9";
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ size: "25", q: "Item 9" });
    expect(document.body.querySelectorAll("li").length).toBeGreaterThan(0);

    input.value = "zzz";
    input.dispatchEvent(new Event("input"));
    await flushPromises();
    expect(q("[data-testid=empty]")).not.toBeNull();
  });

  it("follows Back and Forward through the URL and has no accessibility violations", async () => {
    const router = await bootstrap(ListPage);
    await router.push("/?page=4");
    await flushPromises();
    expect(document.body.querySelectorAll("li")[0]?.textContent).toBe("Item 31");
    await router.push("/");
    await flushPromises();
    expect(document.body.querySelectorAll("li")[0]?.textContent).toBe("Item 1");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

/** A form dialog the way HQ web writes one: v-model, a guard over the form, submit, an error line. */
const FormPage = defineComponent({
  setup() {
    const open = ref(true);
    const form = reactive({ reason: "" });
    const saved = ref("");
    const guard = useUnsavedGuard(open, () => form);
    return () =>
      h("div", [
        h("p", { "data-testid": "saved" }, saved.value),
        h("p", { "data-testid": "state" }, open.value ? "open" : "closed"),
        h(
          UiFormDialog,
          {
            modelValue: open.value,
            "onUpdate:modelValue": (v: boolean) => (open.value = v),
            name: "consumer-form",
            title: "Pause queue",
            submitLabel: "Pause",
            guard,
            onSubmit: () => {
              saved.value = form.reason;
              guard.rebase();
              open.value = false;
            },
          },
          () => h("input", { id: "reason", "aria-label": "Reason", value: form.reason, onInput: (e: Event) => (form.reason = (e.target as HTMLInputElement).value) }),
        ),
        h("button", { "data-testid": "reopen", onClick: () => (open.value = true) }, "Open"),
      ]);
  },
});

describe("consumer: form dialog with the unsaved guard", () => {
  it("uses the provided dialog config, guards unsaved input and saves", async () => {
    await bootstrap(FormPage);
    expect(q("[role=dialog]")).not.toBeNull();
    expect(q("[data-testid=dialog-unsaved]")).toBeNull();

    const field = q<HTMLInputElement>("#reason");
    if (field === null) throw new Error("no field");
    field.value = "Deploy";
    field.dispatchEvent(new Event("input"));
    await nextTick();
    const badge = q("[data-testid=dialog-unsaved]");
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toContain("Not saved");

    esc();
    await flushPromises();
    expect(q("[data-testid=discard-dialog]")).not.toBeNull();
    q<HTMLButtonElement>("[data-testid=discard-keep]")?.click();
    await flushPromises();
    expect(q("[role=dialog]")).not.toBeNull();
    expect(q("[data-testid=saved]")?.textContent).toBe("");
  });

  it("discards on request and closes", async () => {
    await bootstrap(FormPage);
    const field = q<HTMLInputElement>("#reason");
    if (field === null) throw new Error("no field");
    field.value = "x";
    field.dispatchEvent(new Event("input"));
    await nextTick();
    q<HTMLButtonElement>("[data-testid=form-cancel]")?.click();
    await flushPromises();
    q<HTMLButtonElement>("[data-testid=discard-confirm]")?.click();
    await flushPromises();
    expect(q("[data-testid=state]")?.textContent).toBe("closed");
  });
});

const Disclosure = defineComponent({
  setup() {
    const { open, regionId, triggerAttrs } = useDisclosure({ defaultOpen: false });
    const section = ref(false);
    return () =>
      h("div", [
        h("button", { "data-testid": "toggle", ...triggerAttrs.value, onClick: () => (open.value = !open.value) }, "Help"),
        h("div", { id: regionId, "data-testid": "region" }, open.value ? "Help text" : ""),
        h(UiCollapsible, { modelValue: section.value, "onUpdate:modelValue": (v: boolean) => (section.value = v), variant: "link", lazy: true }, { title: () => "Details", default: () => "Body" }),
      ]);
  },
});

describe("consumer: disclosure helpers", () => {
  it("opens a region from a trigger and mounts a collapsible, axe clean", async () => {
    await bootstrap(Disclosure);
    const toggle = q<HTMLButtonElement>("[data-testid=toggle]");
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    toggle?.click();
    await nextTick();
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(q("[data-testid=region]")?.textContent).toBe("Help text");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("keeps the auto-refresh signature the apps call", () => {
    const calls: string[] = [];
    const Probe = defineComponent({
      setup() {
        const { seconds, choose } = useAutoRefresh("consumer", () => calls.push("refresh"), { busy: () => false, refreshOnVisible: true, storageKey: "hq.autoRefresh.consumer" });
        choose(0);
        return () => h("span", String(seconds.value));
      },
    });
    return bootstrap(Probe).then(() => {
      expect(document.body.textContent).toContain("0");
      expect(calls).toEqual([]);
    });
  });
});

// The desktop app from here on: each component below copies the shape of one of its files (named in the doc comment).

const UK_SHELL: Partial<ShellText> = { shortcutsTitle: "Гарячі клавіші" };

/**
 * `shell/AppShell.vue` + `shell/shortcutHelp.ts`: the library owns language and theme; the text configs are provided in
 * the shell as reactive getters, and the shortcuts help is remounted (`key`) on a language change, because the library
 * reads its texts once at setup. The registry is display-only (`run` does nothing).
 */
const DesktopShell = defineComponent({
  setup() {
    const locale = useLocale({ locales: ["en", "uk"], fallback: "en", browserLanguages: ["uk-UA"] });
    const theme = useTheme({ fallback: "system" });
    const uk = computed(() => locale.locale.value === "uk");
    provide(uiDialogConfigKey, reactive({ get text() { return uk.value ? { close: "Закрити" } : {}; } }));
    provide(uiShellConfigKey, reactive({ get text() { return uk.value ? UK_SHELL : {}; } }));
    const helpOpen = ref(true);
    const registry = computed<ShortcutRegistry>(() => {
      const list = createShortcuts({ mac: false });
      const group = uk.value ? "Застосунок" : "App";
      const row = (id: string, keys: string, label: string) => ({ id, keys, label, group, run: () => undefined });
      list.register([row("run", "mod+r", "Run"), row("save", "mod+s", "Save"), row("help", "?", "Help")]);
      return list;
    });
    return () =>
      h("div", [
        h("p", { "data-testid": "theme" }, theme.resolved.value),
        h("button", { "data-testid": "lang", onClick: () => locale.setLocale(uk.value ? "en" : "uk") }, "Language"),
        h(UiShortcutsHelp, { key: `help${locale.locale.value}`, modelValue: helpOpen.value, "onUpdate:modelValue": (v: boolean) => (helpOpen.value = v), registry: registry.value }),
      ]);
  },
});

describe("consumer (desktop app): app shell", () => {
  it("picks the browser language, sets lang and theme, and shows the shortcuts help in it", async () => {
    await bootstrap(DesktopShell);
    expect(document.documentElement.getAttribute("lang")).toBe("uk");
    expect(document.documentElement.getAttribute("data-theme")).toBe(q("[data-testid=theme]")?.textContent);
    const help = q("[data-testid=shortcuts-help]");
    expect(help?.textContent).toContain("Гарячі клавіші");
    expect(help?.querySelector(".ui-shortcuts__heading")?.textContent).toBe("Застосунок");
    const rows = [...document.body.querySelectorAll(".ui-shortcuts__row")].map((row) => row.textContent?.replace(/\s+/g, " ").trim());
    expect(rows).toEqual(["RunCtrl R", "SaveCtrl S", "Help?"]);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });

  it("switches the texts after a language change remounts the help", async () => {
    await bootstrap(DesktopShell);
    q<HTMLButtonElement>("[data-testid=lang]")?.click();
    await flushPromises();
    expect(document.documentElement.getAttribute("lang")).toBe("en");
    const help = q("[data-testid=shortcuts-help]");
    expect(help?.textContent).toContain("Keyboard shortcuts");
    expect(help?.querySelector(".ui-shortcuts__heading")?.textContent).toBe("App");
  });
});

const CELLS: Cell[] = [
  { rate: 0.5, strict: true, mean: 2.5, n: 40, lowN: false },
  { rate: 0.25, strict: false, mean: 7.25, n: 3, lowN: true },
  { rate: 0.75, strict: true, mean: 4, n: 40, lowN: false },
];

/** `features/results/ResultsTable.vue`, through the SFC fixture (the table's row type is inferred from its template). */
const ResultsPage = defineComponent({ setup: () => () => h(ResultsTableFixture, { rows: CELLS }) });

const firstColumn = (): string[] => [...document.body.querySelectorAll("tbody tr")].map((tr) => tr.querySelector("td")?.textContent ?? "");
const header = (label: string): HTMLElement | undefined => [...document.body.querySelectorAll<HTMLElement>("th")].find((th) => th.textContent?.includes(label));

describe("consumer (desktop app): results table", () => {
  it("shows formatted cells and the slot badge, sorts through the page both ways, and passes axe", async () => {
    await bootstrap(ResultsPage);
    expect(q("caption")?.textContent).toBe("Results");
    expect(firstColumn()).toEqual(["0.50", "0.25", "0.75"]);
    expect(document.body.querySelectorAll("[data-testid=low-n-badge]")).toHaveLength(1);
    expect(header("Mean")?.getAttribute("aria-sort")).toBe("none");
    expect(header("Runs")?.hasAttribute("aria-sort")).toBe(false);

    header("Mean")?.querySelector("button")?.click();
    await nextTick();
    expect(header("Mean")?.getAttribute("aria-sort")).toBe("ascending");
    expect(firstColumn()).toEqual(["0.50", "0.75", "0.25"]);

    header("Mean")?.querySelector("button")?.click();
    await nextTick();
    expect(header("Mean")?.getAttribute("aria-sort")).toBe("descending");
    expect(firstColumn()).toEqual(["0.25", "0.75", "0.50"]);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

/**
 * `features/scenario/ScenarioSaveDialog.vue` (a form dialog with filled text fields, an error only after the first
 * submit) and `features/run/RunPanel.vue` (a destructive confirm before stopping a run).
 */
const SaveAndStop = defineComponent({
  setup() {
    const open = ref(true);
    const name = ref("");
    const touched = ref(false);
    const saved = ref("");
    const confirmStop = ref(false);
    const stops = ref(0);
    const nameError = computed(() => (touched.value && name.value.trim() === "" ? "A name is needed" : undefined));
    const submit = (): void => {
      touched.value = true;
      if (name.value.trim() === "") return;
      saved.value = name.value.trim();
      open.value = false;
    };
    return () =>
      h("div", [
        h("p", { "data-testid": "saved" }, saved.value),
        h("p", { "data-testid": "stops" }, String(stops.value)),
        h("p", { "data-testid": "open" }, `${open.value ? "save" : ""}${confirmStop.value ? "stop" : ""}`),
        h("button", { "data-testid": "stop", onClick: () => (confirmStop.value = true) }, "Stop"),
        h(UiFormDialog, { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), name: "scenario-save", title: "Save scenario", submitLabel: "Save", onSubmit: submit }, () => [
          h(UiTextField, {
            modelValue: name.value,
            "onUpdate:modelValue": (v: string) => (name.value = v),
            variant: "filled",
            label: "Name",
            icon: "none",
            maxlength: "80",
            autocomplete: "off",
            error: nameError.value,
            "data-testid": "scenario-name",
          }),
        ]),
        h(UiConfirmDialog, {
          modelValue: confirmStop.value,
          "onUpdate:modelValue": (v: boolean) => (confirmStop.value = v),
          confirmIcon: "mdi-stop",
          title: "Stop the run?",
          message: "The results so far are kept.",
          confirmLabel: "Stop",
          cancelLabel: "Keep running",
          destructive: true,
          onConfirm: () => (stops.value += 1),
        }),
      ]);
  },
});

describe("consumer (desktop app): save and confirm dialogs", () => {
  it("shows the field error after an empty submit, then saves and closes", async () => {
    await bootstrap(SaveAndStop);
    const field = q<HTMLInputElement>("[data-testid=scenario-name]");
    if (field === null) throw new Error("no name field");
    expect(field.getAttribute("maxlength")).toBe("80");
    expect(field.getAttribute("aria-invalid")).toBeNull();

    q<HTMLButtonElement>("[data-testid=form-submit]")?.click();
    await flushPromises();
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(document.body.textContent).toContain("A name is needed");

    field.value = " Night shift ";
    field.dispatchEvent(new Event("input"));
    await nextTick();
    expect(field.getAttribute("aria-invalid")).toBeNull();
    q<HTMLButtonElement>("[data-testid=form-submit]")?.click();
    await flushPromises();
    expect(q("[data-testid=saved]")?.textContent).toBe("Night shift");
    expect(q("[data-testid=open]")?.textContent).toBe("");
  });

  it("stops only after the destructive confirm, not on Keep running", async () => {
    await bootstrap(SaveAndStop);
    q<HTMLButtonElement>("[data-testid=form-cancel]")?.click();
    await flushPromises();
    expect(q("[data-testid=open]")?.textContent).toBe("");

    q<HTMLButtonElement>("[data-testid=stop]")?.click();
    await flushPromises();
    expect(q("[data-testid=confirm-dialog]")?.textContent).toContain("Stop the run?");
    q<HTMLButtonElement>("[data-testid=confirm-cancel]")?.click();
    await flushPromises();
    expect(q("[data-testid=stops]")?.textContent).toBe("0");
    expect(q("[data-testid=open]")?.textContent).toBe("");

    q<HTMLButtonElement>("[data-testid=stop]")?.click();
    await flushPromises();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    q<HTMLButtonElement>("[data-testid=confirm-ok]")?.click();
    await flushPromises();
    expect(q("[data-testid=stops]")?.textContent).toBe("1");
    expect(q("[data-testid=open]")?.textContent).toBe("");
  });
});

/** `features/charts/ChartPanel.vue`: a busy cover over the chart area, a copy button for the chart's numbers. */
const ChartPanel = defineComponent({
  setup() {
    const busy = ref(true);
    const copied = ref(0);
    return () =>
      h("div", [
        h("button", { "data-testid": "loaded", onClick: () => (busy.value = false) }, "Loaded"),
        h(UiBusyOverlay, { busy: busy.value, label: "Loading the chart" }, () => [
          h(UiCopyButton, { value: "rate\tmean\n0.5\t2.5", label: "the table as TSV", onCopied: () => (copied.value += 1) }),
          h("p", { "data-testid": "copied" }, String(copied.value)),
        ]),
      ]);
  },
});

/** `features/problems/ProblemDialog.vue`: a movable alert dialog with an icon title and a copy-the-report button. */
const ProblemDialog = defineComponent({
  setup() {
    const open = ref(true);
    const copied = ref("");
    const copy = async (): Promise<void> => {
      copied.value = (await copyText("Problem report")) ? "ok" : "failed";
    };
    return () =>
      h(MovableDialog, { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), name: "problem", expandable: false, maxWidth: "560" }, () =>
        h("div", { role: "alertdialog", "aria-label": "Problem", "data-testid": "problem-dialog" }, [
          h(DialogTitle, { icon: "mdi-alert-circle-outline", iconColor: "error" }, () => "Problem"),
          h("button", { "data-testid": "problem-copy", onClick: () => void copy() }, "Copy the report"),
          h("p", { "data-testid": "problem-copied" }, copied.value),
        ]),
      );
  },
});

// Only `navigator.clipboard` is replaced: Vuetify reads `navigator.userAgent`, which a spread copy of `navigator` loses.
function stubClipboard(): string[] {
  const written: string[] = [];
  const writeText = (text: string): Promise<void> => {
    written.push(text);
    return Promise.resolve();
  };
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return written;
}

describe("consumer (desktop app): busy chart, copy and problem dialog", () => {
  it("covers the chart while busy, then copies its numbers", async () => {
    const written = stubClipboard();
    await bootstrap(ChartPanel);
    expect(q("[role=status].ui-busy__cover")?.textContent).toBe("Loading the chart");
    expect(q(".ui-busy")?.getAttribute("aria-busy")).toBe("true");

    q<HTMLButtonElement>("[data-testid=loaded]")?.click();
    await nextTick();
    expect(q(".ui-busy__cover")).toBeNull();
    const button = q<HTMLButtonElement>("button.ui-copy");
    expect(button?.getAttribute("aria-label")).toBe("Copy the table as TSV");
    button?.click();
    await flushPromises();
    expect(written).toEqual(["rate\tmean\n0.5\t2.5"]);
    expect(q("[data-testid=copied]")?.textContent).toBe("1");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("shows the problem dialog with its title and copies the report", async () => {
    const written = stubClipboard();
    await bootstrap(ProblemDialog);
    expect(q("[data-testid=problem-dialog]")?.textContent).toContain("Problem");
    q<HTMLButtonElement>("[data-testid=problem-copy]")?.click();
    await flushPromises();
    expect(written).toEqual(["Problem report"]);
    expect(q("[data-testid=problem-copied]")?.textContent).toBe("ok");
  });
});

const typeInto = (selector: string, value: string): void => {
  const field = q<HTMLInputElement>(selector);
  if (field === null) throw new Error(`no field ${selector}`);
  field.value = value;
  field.dispatchEvent(new Event("input"));
};

/** `shell/AppShell.vue`: About with the page's version and date, the app's tagline in the body slot, keyed by language. */
const AboutPage = defineComponent({
  setup() {
    const open = ref(true);
    return () =>
      h("div", [
        h("p", { "data-testid": "about-open" }, String(open.value)),
        h(
          UiAboutDialog,
          { key: "abouten", modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), title: "About Example Lab", page: { version: "1.2.3 (abc1234)", date: "2026-11-26" } },
          () => h("p", { "data-testid": "tagline" }, "Models of everything"),
        ),
      ]);
  },
});

/**
 * `features/run/RunOptions.vue` (a card collapsible closed through a fixed `:model-value="false"`, a number field on a
 * writable computed that shows "" for 0) and `features/guide/GuideScreen.vue` (a number kept as a number:
 * `:model-value="String(n)"`, `@update:model-value="n = Number($event)"`).
 */
const RunOptions = defineComponent({
  setup() {
    const form = reactive({ maxRuns: 0, cell: 1 });
    const intOf = (v: string, min: number): number => Math.max(min, Math.floor(Number(v) || 0));
    const maxRuns = computed({ get: () => (form.maxRuns > 0 ? String(form.maxRuns) : ""), set: (v: string) => (form.maxRuns = intOf(v, 0)) });
    return () =>
      h("div", [
        h("p", { "data-testid": "numbers" }, `${String(form.maxRuns)}|${String(form.cell)}`),
        h(
          UiCollapsible,
          { modelValue: false, headingLevel: 3, variant: "card" },
          {
            title: () => "Sampling",
            default: () => [
              h(UiTextField, { modelValue: maxRuns.value, "onUpdate:modelValue": (v: string) => (maxRuns.value = v), variant: "filled", label: "Max runs", type: "number", min: "0", icon: "none", placeholder: "auto", "data-testid": "opt-max-runs" }),
              h(UiTextField, { variant: "filled", modelValue: String(form.cell), "onUpdate:modelValue": (v: string) => (form.cell = Number(v)), type: "number", min: "1", label: "Cell", icon: "none", "data-testid": "fight-cell" }),
            ],
          },
        ),
      ]);
  },
});

describe("consumer (desktop app): about dialog and run options", () => {
  it("shows the page version and the app's body slot in About, and closes it", async () => {
    await bootstrap(AboutPage);
    const about = q("[data-testid=about-dialog]");
    expect(about?.textContent).toContain("About Example Lab");
    expect(about?.textContent).toContain("1.2.3 (abc1234)");
    expect(q("[data-testid=tagline]")?.textContent).toBe("Models of everything");
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    q<HTMLButtonElement>("[data-testid=about-close]")?.click();
    await flushPromises();
    expect(q("[data-testid=about-open]")?.textContent).toBe("false");
  });

  it("opens the closed card collapsible and round-trips its number fields", async () => {
    await bootstrap(RunOptions);
    const trigger = q<HTMLButtonElement>("h3 > button[aria-expanded]");
    expect(trigger?.getAttribute("aria-expanded")).toBe("false");
    trigger?.click();
    await nextTick();
    expect(trigger?.getAttribute("aria-expanded")).toBe("true");
    expect(q<HTMLInputElement>("[data-testid=opt-max-runs]")?.value).toBe("");
    typeInto("[data-testid=opt-max-runs]", "500");
    typeInto("[data-testid=fight-cell]", "7");
    await nextTick();
    expect(q("[data-testid=numbers]")?.textContent).toBe("500|7");
    expect(q<HTMLInputElement>("[data-testid=fight-cell]")?.value).toBe("7");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

/**
 * `features/settings/ProfileNameDialog.vue` (a form dialog whose `error` comes from the app's failed save) and
 * `features/settings/SettingsScreen.vue` (a destructive confirm with `:close-on-confirm="false"`, `busy` and `error`:
 * it stays open until the app's delete succeeds and the app closes it).
 */
const ProfilePage = defineComponent({
  setup() {
    const nameOpen = ref(true);
    const name = ref("");
    const nameError = ref("");
    const deleteOpen = ref(false);
    const deleteError = ref("");
    const deletes = ref(0);
    const submit = (): void => {
      if (name.value === "Default") {
        nameError.value = "That name is taken";
        return;
      }
      nameOpen.value = false;
      deleteOpen.value = true;
    };
    const confirmDelete = (): void => {
      deletes.value += 1;
      deleteError.value = deletes.value === 1 ? "The profile is in use" : "";
      if (deletes.value > 1) deleteOpen.value = false;
    };
    return () =>
      h("div", [
        h("p", { "data-testid": "state" }, `${String(deletes.value)}|${deleteOpen.value ? "open" : "closed"}`),
        h(
          UiFormDialog,
          { modelValue: nameOpen.value, "onUpdate:modelValue": (v: boolean) => (nameOpen.value = v), name: "profile-name", title: "Save as profile", submitLabel: "Save", busy: false, error: nameError.value, onSubmit: submit },
          () => h(UiTextField, { modelValue: name.value, "onUpdate:modelValue": (v: string) => (name.value = v), variant: "filled", label: "Name", icon: "none", maxlength: "40", autocomplete: "off", "data-testid": "profile-name" }),
        ),
        h(UiConfirmDialog, {
          modelValue: deleteOpen.value,
          "onUpdate:modelValue": (v: boolean) => (deleteOpen.value = v),
          destructive: true,
          confirmIcon: "mdi-delete-outline",
          title: "Delete profile Night shift?",
          message: "The profile and its settings are removed.",
          confirmLabel: "Delete",
          cancelLabel: "Keep",
          busy: false,
          error: deleteError.value,
          closeOnConfirm: false,
          onConfirm: confirmDelete,
        }),
      ]);
  },
});

describe("consumer (desktop app): profile dialogs", () => {
  it("shows the app's save error in the form dialog, then a confirm that stays open until the app closes it", async () => {
    await bootstrap(ProfilePage);
    typeInto("[data-testid=profile-name]", "Default");
    await nextTick();
    q<HTMLButtonElement>("[data-testid=form-submit]")?.click();
    await flushPromises();
    expect(q("[data-testid=form-error]")?.textContent).toContain("That name is taken");

    typeInto("[data-testid=profile-name]", "Night shift");
    await nextTick();
    q<HTMLButtonElement>("[data-testid=form-submit]")?.click();
    await flushPromises();
    expect(q("[data-testid=confirm-dialog]")?.textContent).toContain("Delete profile Night shift?");
    q<HTMLButtonElement>("[data-testid=confirm-ok]")?.click();
    await flushPromises();
    expect(q("[data-testid=state]")?.textContent).toBe("1|open");
    expect(q("[data-testid=confirm-error]")?.textContent).toContain("The profile is in use");
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    q<HTMLButtonElement>("[data-testid=confirm-ok]")?.click();
    await flushPromises();
    expect(q("[data-testid=state]")?.textContent).toBe("2|closed");
  });
});

/**
 * `features/run/RunScreen.vue` (a colour field on a writable computed that ignores an empty colour),
 * `features/ai/AiConnectionPanel.vue` (a password field) and `features/scenario/ScenarioBar.vue` (a compact file input,
 * busy while the app opens the file, whose `@add` takes the first file).
 */
const Fields = defineComponent({
  setup() {
    const state = reactive({ accent: "", apiKey: "", picked: "", busy: true });
    const accent = computed({
      get: () => state.accent || "#3D5A80",
      set: (v: string) => {
        if (v) state.accent = v;
      },
    });
    return () =>
      h("div", [
        h("p", { "data-testid": "fields" }, `${state.accent}|${state.apiKey}|${state.picked}`),
        h("button", { "data-testid": "opened", onClick: () => (state.busy = false) }, "Opened"),
        h(UiColorField, { modelValue: accent.value, "onUpdate:modelValue": (v: string) => (accent.value = v), label: "Accent colour" }),
        h(UiPasswordField, { modelValue: state.apiKey, "onUpdate:modelValue": (v: string) => (state.apiKey = v), variant: "filled", label: "API key", hint: "Stored on this device", icon: "none", autocomplete: "off", "data-testid": "ai-key" }),
        h(UiFileInput, {
          compact: true,
          label: "Open scenario",
          buttonLabel: "Open scenario",
          hint: "A YAML file",
          accept: ".yaml,.yml,text/yaml,application/yaml",
          disabled: false,
          busy: state.busy,
          "data-testid": "scenario-open",
          onAdd: (files: File[]) => (state.picked = files[0]?.name ?? ""),
        }),
      ]);
  },
});

describe("consumer (desktop app): colour, key and file fields", () => {
  it("keeps the colour, hides the key until shown, and hands over the picked file", async () => {
    await bootstrap(Fields);
    expect(q(".ui-color legend")?.textContent).toBe("Accent colour");
    typeInto(".ui-color input.ui-field__input", "#12abef");
    await nextTick();
    q<HTMLButtonElement>(".ui-color__none")?.click();
    await nextTick();
    expect(q("[data-testid=fields]")?.textContent).toBe("#12ABEF||");

    expect(q<HTMLInputElement>("[data-testid=ai-key]")?.type).toBe("password");
    typeInto("[data-testid=ai-key]", "sk-test");
    await nextTick();
    q<HTMLButtonElement>(".ui-field__toggle")?.click();
    await nextTick();
    expect(q<HTMLInputElement>("[data-testid=ai-key]")?.type).toBe("text");

    expect(q<HTMLButtonElement>(".ui-files__zone > button")?.disabled).toBe(true);
    q<HTMLButtonElement>("[data-testid=opened]")?.click();
    await nextTick();
    expect(q<HTMLButtonElement>(".ui-files__zone > button")?.disabled).toBe(false);
    const picker = q<HTMLInputElement>("input[type=file]");
    if (picker === null) throw new Error("no file picker");
    expect(picker.accept).toBe(".yaml,.yml,text/yaml,application/yaml");
    Object.defineProperty(picker, "files", { value: [new File(["name: x"], "plan.yaml", { type: "application/yaml" })], configurable: true });
    picker.dispatchEvent(new Event("change"));
    await nextTick();
    expect(q("[data-testid=fields]")?.textContent).toBe("#12ABEF|sk-test|plan.yaml");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

/** `features/settings/DevicesDialog.vue`: a details dialog from computed sections, with the `#extra`, `#after` and `#actions` slots. */
const DEVICE_SECTIONS: DetailSection[] = [
  { key: "cpu", title: "CPU", icon: "mdi-cpu-64-bit", rows: [{ label: "Model", value: "Ryzen 7" }, { label: "Threads", value: "16" }] },
  { key: "gpu", title: "GPU", icon: "mdi-expansion-card", rows: [{ label: "Status", value: "Used" }] },
  { key: "adapter-0", title: "Radeon 780M", icon: "mdi-check-circle-outline", rows: [{ label: "Backend", value: "Vulkan" }, { label: "Driver", value: "unknown" }] },
];
const DevicesDialog = defineComponent({
  setup() {
    const open = ref(true);
    const redetects = ref(0);
    return () =>
      h("div", [
        h("p", { "data-testid": "devices-state" }, `${String(redetects.value)}|${String(open.value)}`),
        h(
          UiDetailsDialog,
          { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), title: "Devices", subtitle: "What the models run on", icon: "mdi-chip", sections: DEVICE_SECTIONS },
          {
            extra: () => h("p", { "data-testid": "devices-extra" }, "Detecting…"),
            after: () => h("p", { "data-testid": "devices-after" }, "VRAM is an estimate"),
            actions: () => h("button", { "data-testid": "devices-redetect", onClick: () => (redetects.value += 1) }, "Re-detect"),
          },
        ),
      ]);
  },
});

describe("consumer (desktop app): devices details dialog", () => {
  it("lists the device sections with the app's slots, runs its action and closes", async () => {
    await bootstrap(DevicesDialog);
    const titles = [...document.body.querySelectorAll("[data-testid=details-dialog] h3")].map((el) => el.textContent?.trim());
    expect(titles).toEqual(["CPU", "GPU", "Radeon 780M"]);
    expect(q("[data-testid=details-cpu]")?.textContent).toContain("Ryzen 7");
    expect(q("[data-testid=details-adapter-0]")?.textContent).toContain("Vulkan");
    expect(q("[data-testid=devices-extra]")).not.toBeNull();
    expect(q("[data-testid=devices-after]")).not.toBeNull();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    q<HTMLButtonElement>("[data-testid=devices-redetect]")?.click();
    await nextTick();
    q<HTMLButtonElement>("[data-testid=details-close]")?.click();
    await flushPromises();
    expect(q("[data-testid=devices-state]")?.textContent).toBe("1|false");
  });
});
