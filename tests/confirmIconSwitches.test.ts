// The confirm dialog's title icon colour, and the theme and language switches: injected text that follows a language
// change, test ids, and no shrinking in a crowded bar.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, provide, ref } from "vue";

import { UiConfirmDialog, UiLanguageSwitch, UiThemeSwitch, uiLocaleConfigKey, uiThemeConfigKey } from "../src";
import { cleanup, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
});

async function titleIconClasses(props: Record<string, unknown>): Promise<string[]> {
  mountAttached(UiConfirmDialog, { props: { modelValue: true, ...props }, global: { plugins: [vuetify()] } });
  await flushPromises();
  return [...(document.querySelector('[data-testid="dialog-icon"]')?.classList ?? [])];
}

describe("confirm dialog title icon colour", () => {
  it("colours the app's own icon on a warning question", async () => {
    expect(await titleIconClasses({ warning: true, icon: "mdi-bell" })).toContain("text-warning");
  });

  it("leaves the app's own icon uncoloured on a plain question", async () => {
    expect(await titleIconClasses({ icon: "mdi-bell" })).not.toContain("text-warning");
  });

  it("takes the colour the app names", async () => {
    expect(await titleIconClasses({ icon: "mdi-bell", iconColor: "info" })).toContain("text-info");
  });
});

const languages = [
  { code: "en", label: "English" },
  { code: "uk", label: "Українська" },
];

// A config whose `text` is a getter over the current language, as an app with its own i18n provides it.
function mountSwitches(): { wrapper: VueWrapper; language: ReturnType<typeof ref<"en" | "uk">> } {
  const language = ref<"en" | "uk">("en");
  const Host = defineComponent({
    setup() {
      provide(uiThemeConfigKey, {
        get text() {
          return { label: language.value === "en" ? "Theme" : "Тема" };
        },
      });
      provide(uiLocaleConfigKey, {
        get text() {
          return { label: language.value === "en" ? "Language" : "Мова" };
        },
      });
      return () =>
        h("div", [
          h(UiThemeSwitch, { modelValue: "system" }),
          h(UiLanguageSwitch, { modelValue: "en", locales: languages }),
        ]);
    },
  });
  return { wrapper: mountAttached(Host), language };
}

describe("theme and language switches", () => {
  it("follow a language change in the injected text", async () => {
    const { wrapper, language } = mountSwitches();
    expect(wrapper.get('[data-testid="theme-switch"]').attributes("title")).toContain("Theme");
    language.value = "uk";
    await nextTick();
    expect(wrapper.get('[data-testid="theme-switch"]').attributes("title")).toContain("Тема");
    expect(wrapper.get('[data-testid="language-switch"]').attributes("title")).toContain("Мова");
  });

  it("give the button and each menu item a test id", async () => {
    const { wrapper } = mountSwitches();
    await wrapper.get('[data-testid="theme-switch"]').trigger("click");
    for (const value of ["light", "dark", "system"]) {
      expect(wrapper.find(`[data-testid="theme-switch-${value}"]`).exists()).toBe(true);
    }
    await wrapper.get('[data-testid="language-switch"]').trigger("click");
    expect(wrapper.find('[data-testid="language-switch-uk"]').exists()).toBe(true);
  });

  it("do not shrink below their buttons in a crowded bar", () => {
    const css = readFileSync(resolve(process.cwd(), "src/theme/theme.css"), "utf8");
    expect(css).toMatch(/\.ui-choice--menu \{[^}]*flex-shrink: 0/);
  });
});
