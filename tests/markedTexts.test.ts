// No English is fixed in the kit: every demo example is mounted with each text of the kit in ⟦marks⟧ (`provideUiText`),
// and whatever shows without a mark must come from the example itself. The examples cover every export
// (tests/demo.test.ts), so a new component is checked as soon as it has its demo page.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Component, defineComponent, h, nextTick, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { pages } from "../demo/registry";
import {
  APPEARANCE_TEXT,
  brandIcons,
  DEFAULT_ACTIVITY_LABELS,
  DEFAULT_LIST_TEXT,
  DEFAULT_PAGE_TEXT,
  DEFAULT_PARTS_TEXT,
  DEFAULT_RUN_STEPS_LABELS,
  DEFAULT_SHELL_TEXT,
  provideUiText,
  UI_TEXT_UK,
  type UiText,
  UiChipFilter,
  uiDialogConfigKey,
  UiLogoLoader,
  UiRunSteps,
  UiStatusBar,
  useListText,
  useToasts,
} from "../src";
import { DEFAULT_TEXT, useDialogConfig } from "../src/dialogs/dialogText";
import { DEFAULT_LOCALE_TEXT } from "../src/locale/localeText";
import { THEME_PANEL_TEXT } from "../src/theme/themePanelText";
import { DEFAULT_THEME_TEXT } from "../src/theme/themeText";
import { cleanup, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  // The toast queue is shared: one example's error is not another's text.
  useToasts().clear();
  useToasts().clearHistory();
});

/** Every string of `value` in marks; the forms of a plural (`one | many`) are marked one by one. */
function marked<T>(value: T): T {
  if (typeof value === "string") return value.split(" | ").map((form) => `⟦${form}⟧`).join(" | ") as T;
  if (Array.isArray(value)) return value.map((entry: unknown) => marked(entry)) as T;
  if (typeof value === "object" && value !== null) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, marked(entry as unknown)])) as T;
  return value;
}

const ENGLISH: Required<UiText> = {
  shell: DEFAULT_SHELL_TEXT,
  list: DEFAULT_LIST_TEXT,
  page: DEFAULT_PAGE_TEXT,
  dialog: DEFAULT_TEXT,
  locale: DEFAULT_LOCALE_TEXT,
  theme: DEFAULT_THEME_TEXT,
  themePanel: THEME_PANEL_TEXT.en,
  appearance: APPEARANCE_TEXT.en,
  parts: { ...DEFAULT_PARTS_TEXT, runSteps: DEFAULT_RUN_STEPS_LABELS, activity: DEFAULT_ACTIVITY_LABELS, diagram: UI_TEXT_UK.parts.diagram ?? {} },
};
const MARKED = marked(ENGLISH);

/** `text` without its marked parts; a filled-in text may hold another one, so the inner ones go first. */
function withoutMarks(text: string): string {
  const next = text.replace(/⟦[^⟦⟧]*⟧/gu, " ");
  return next === text ? text.trim() : withoutMarks(next);
}

/** What a person reads or hears in Latin letters: the text nodes and the naming attributes, without what is in marks. */
function unmarked(root: Element): string[] {
  const found: string[] = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
    if (node instanceof Element) {
      for (const name of ["aria-label", "aria-description", "aria-roledescription", "aria-valuetext", "title", "placeholder", "alt"]) found.push(node.getAttribute(name) ?? "");
    } else if (node.parentElement?.closest("style, script, code, pre, svg") === null) {
      found.push(node.textContent ?? "");
    }
  }
  return found.map(withoutMarks).filter((text) => wordsOf(text).length > 0);
}

const wordsOf = (text: string): string[] => text.toLowerCase().match(/\p{Script=Latin}{3,}/gu) ?? [];

const examples = import.meta.glob<{ default: Component }>("../demo/examples/*.vue", { eager: true });
const sources = import.meta.glob<string>("../demo/**/*.{vue,ts}", { eager: true, query: "?raw", import: "default" });

/** The words of an example and of the demo modules it imports. */
function ownWords(file: string): Set<string> {
  const source = sources[file] ?? "";
  const words = new Set(wordsOf(source));
  for (const [, path] of source.matchAll(/from "(\.[^"]+)"/gu)) {
    const target = new URL(path ?? "", `file:///${file.slice(3)}`).pathname.slice(1);
    for (const end of ["", ".ts", ".vue"]) for (const word of wordsOf(sources[`../${target}${end}`] ?? "")) words.add(word);
    if (path === "../data") for (const [name, data] of Object.entries(sources)) if (name.startsWith("../demo/data/")) for (const word of wordsOf(data)) words.add(word);
  }
  return words;
}

// Dates, ages and durations come from `Intl` in the page's language, and a brand's name is its own: not words of the kit.
const INTL = [
  ...Array.from({ length: 12 }, (_, at) => new Date(2026, at, 1 + at)).flatMap((date) =>
    (["long", "short"] as const).flatMap((form) => wordsOf(date.toLocaleDateString("en-US", { month: form, weekday: form }))),
  ),
  ...(["second", "minute", "hour", "day", "week", "month", "year"] as const).flatMap((unit) => [
    ...[-1, -5].flatMap((age) => wordsOf(new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(age, unit))),
    ...(["long", "short"] as const).flatMap((unitDisplay) => [1, 5].flatMap((count) => wordsOf(new Intl.NumberFormat("en", { style: "unit", unit, unitDisplay }).format(count)))),
  ]),
];
// Values an example shows that its source does not spell: the stored theme choice, short language codes.
const VALUES: Readonly<Record<string, readonly string[]>> = {
  "ThemeExample.vue": ["system"],
  "LocaleExample.vue": ["eng", "deu"],
  "UserMenuExample.vue": ["eng", "deu"],
};
const SHARED = new Set([...INTL, ...Object.values(brandIcons).flatMap((icon) => wordsOf(icon.title))]);

describe("every text of the kit goes through provideUiText", () => {
  it.each(pages.flatMap((page) => page.examples.filter((file) => file !== "UiTextExample.vue").map((file) => ({ slug: page.slug, file }))))("$slug / $file", async ({ file }) => {
    const path = `../demo/examples/${file}`;
    const example = examples[path];
    if (example === undefined) throw new Error(`no example ${file}`);
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:rest(.*)*", component: { render: () => null } }] });
    await router.push("/");
    const Marked = defineComponent({
      setup() {
        provideUiText(MARKED);
        return () => h(example.default);
      },
    });
    mountAttached(Marked, { global: { plugins: [vuetify(), router] } });
    await flushPromises();
    const own = new Set([...ownWords(path), ...SHARED, ...(VALUES[file] ?? [])]);
    expect(unmarked(document.body).filter((text) => wordsOf(text).some((word) => !own.has(word)))).toEqual([]);
  });
});

describe("provideUiText", () => {
  it("changes the language of mounted parts, and a part's own prop wins", async () => {
    const text = ref<UiText>({});
    const Page = defineComponent({
      setup() {
        provideUiText(text);
        return () => [
          h(UiStatusBar, { items: [] }),
          h(UiStatusBar, { items: [], label: "Mine" }),
          h(UiChipFilter, { label: "Skills", groups: [], items: [] }),
          h(UiRunSteps, { steps: [], labels: { region: "My steps" } }),
          h(UiLogoLoader),
        ];
      },
    });
    const wrapper = mountAttached(Page);
    const host = wrapper.element.parentElement ?? document.body;
    await nextTick();
    expect([...host.querySelectorAll(".ui-status-bar")].map((bar) => bar.getAttribute("aria-label"))).toEqual(["Status", "Mine"]);
    text.value = UI_TEXT_UK;
    await nextTick();
    expect([...host.querySelectorAll(".ui-status-bar")].map((bar) => bar.getAttribute("aria-label"))).toEqual(["Стан", "Mine"]);
    expect(host.textContent).toContain("Усі");
    expect(host.textContent).toContain("Завантаження");
    expect(host.querySelector(".ui-run-steps")?.getAttribute("aria-label")).toBe("My steps");
  });

  it("keeps the rest of a config provided before it, on an app too", () => {
    const seen: string[] = [];
    const Probe = defineComponent({
      setup() {
        const dialog = useDialogConfig();
        seen.push(dialog.text.close, dialog.text.expand, dialog.icons.close, useListText().search);
        return () => null;
      },
    });
    mountAttached(Probe, {
      global: {
        provide: { [uiDialogConfigKey as symbol]: { text: { close: "Shut", expand: "Bigger" }, icons: { close: "x" } } },
        plugins: [{ install: (app: Parameters<typeof provideUiText>[1]) => { provideUiText({ dialog: { close: "Закрити" }, list: { search: "Пошук" } }, app); } }],
      },
    });
    expect(seen).toEqual(["Закрити", "Bigger", "x", "Пошук"]);
  });

  it("has every text of every group in Ukrainian", () => {
    const keys = (value: unknown): string[] =>
      typeof value === "object" && value !== null && !Array.isArray(value) ? Object.entries(value).flatMap(([key, entry]) => [key, ...keys(entry).map((inner) => `${key}.${inner}`)]).sort() : [];
    expect(keys(UI_TEXT_UK)).toEqual(keys(ENGLISH));
  });
});
