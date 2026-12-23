<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./theme/themePanel.css";
import { resolveTheme, systemPrefersDark, THEME_PREFERENCES } from "./theme/theme";
import type { ThemePreference } from "./theme/theme";
import { AAA_TEXT, AA_TEXT } from "./theme/themeColors";
import ThemePanelChoice from "./theme/ThemePanelChoice.vue";
import type { PanelOption } from "./theme/ThemePanelChoice.vue";
import ThemePanelColor from "./theme/ThemePanelColor.vue";
import {
  accentColor,
  applyPanelValue,
  DEFAULT_THEME_PANEL_KEY,
  defaultValue,
  exportPanelValue,
  presetForScheme,
  presetsForMode,
  readPanelValue,
  resolveContrast,
  sanitizeValue,
  systemPrefersMoreContrast,
  THEME_CONTRASTS,
  themeColors,
} from "./theme/themePanelState";
import type { ExtensionStorageArea, ThemePanelDefaults, ThemePanelValue, ThemeSchemeValue } from "./theme/themePanelState";
import { THEME_PANEL_TEXT } from "./theme/themePanelText";
import type { ThemePanelLocale, ThemePanelText } from "./theme/themePanelText";
import { THEME_ACCENTS } from "./theme/themePresets";
import { createThemeSyncStore, extensionThemeStorage } from "./theme/themeStorage";
import type { AsyncThemeStorage } from "./theme/themeStorage";
import { uiThemeConfigKey } from "./theme/themeText";

/**
 * The "Theme and colors" panel: light, dark or follow the system; default, strong (AAA 7:1) or system contrast;
 * separate Light and Dark theme sections (named presets, accent swatches, custom accent, background and foreground
 * guarded at WCAG AA / AAA); an optional `basics` slot after the contrast (`UiAppearancePanel` puts the font there); an
 * optional `preview` slot; Reset to the brand default. `defaults` is a plain object an
 * app fills from its brand config (`preset`, `accent`, `allowedPresets`, optionally `mode` and `contrast`). The choice
 * is bound with `v-model`, remembered in `localStorage` under `storageName` (migrating `v1` to `v2`) and optionally
 * synced through `asyncStorage`, and written to the page (`data-theme`, `data-contrast`, `color-scheme` and `--ui-*`
 * variables on `<html>`, or on `root`) as it changes. `apply` off leaves the page alone and shows only the preview.
 * Texts: `locale` picks the built-in English, Ukrainian or Russian set; `text` or `uiThemeConfigKey.panelText` override
 * single strings. In a browser
 * extension pass `extensionStorage` (`chrome.storage.local`): the choice is then also kept there, read from it when the
 * panel opens and followed when another window changes it. `exportable` adds an "Export theme" button that saves the
 * choice and its colour variables as a JSON file and emits `export` with the text. Without the panel,
 * `watchStoredPanelValue` keeps a page on the choice, and `static/theme-init.js` paints it first under a strict CSP.
 */
const props = withDefaults(
  defineProps<{
    defaults: ThemePanelDefaults;
    storageName?: string;
    locale?: ThemePanelLocale;
    text?: Partial<ThemePanelText>;
    root?: HTMLElement | undefined;
    apply?: boolean;
    asyncStorage?: AsyncThemeStorage | undefined;
    extensionStorage?: ExtensionStorageArea | undefined;
    exportable?: boolean;
  }>(),
  {
    storageName: DEFAULT_THEME_PANEL_KEY,
    locale: "en",
    text: () => ({}),
    root: undefined,
    apply: true,
    asyncStorage: undefined,
    extensionStorage: undefined,
    exportable: false,
  },
);
const model = defineModel<ThemePanelValue | undefined>({ default: undefined });
const emit = defineEmits<{ reset: []; export: [json: string] }>();

const titleId = useId();
const lightTitleId = useId();
const darkTitleId = useId();
const prefersDark = ref(systemPrefersDark());
const prefersMoreContrast = ref(systemPrefersMoreContrast());
const injected = inject(uiThemeConfigKey, {});
const t = computed<ThemePanelText>(() => ({ ...THEME_PANEL_TEXT[props.locale], ...injected.panelText, ...props.text }));

// `asyncStorage` wins; else an extension's storage area, when given, is the store behind the page's own cache.
const syncStore = computed(() => {
  const asyncStorage = props.asyncStorage ?? (props.extensionStorage === undefined ? undefined : extensionThemeStorage(props.extensionStorage));
  return createThemeSyncStore(asyncStorage === undefined ? {} : { asyncStorage });
});
const stored = ref<ThemePanelValue | undefined>(readPanelValue(props.storageName, props.defaults));
const value = computed(() => model.value ?? stored.value ?? defaultValue(props.defaults));
const resolved = computed(() => resolveTheme(value.value.mode, prefersDark.value));
const resolvedContrast = computed(() => resolveContrast(value.value.contrast, prefersMoreContrast.value));
const contrastMin = computed(() => (resolvedContrast.value === "strong" ? AAA_TEXT : AA_TEXT));

const lightPreset = computed(() => presetForScheme(value.value.light, props.defaults, "light"));
const darkPreset = computed(() => presetForScheme(value.value.dark, props.defaults, "dark"));
const lightColors = computed(() => themeColors(value.value.light, lightPreset.value, resolvedContrast.value));
const darkColors = computed(() => themeColors(value.value.dark, darkPreset.value, resolvedContrast.value));
const colors = computed(() => (resolved.value === "dark" ? darkColors.value : lightColors.value));

function change(next: ThemePanelValue): void {
  const clean = sanitizeValue(next, props.defaults, prefersDark.value);
  stored.value = clean;
  model.value = clean;
  syncStore.value.write(props.storageName, clean, props.defaults);
}
function exportTheme(): void {
  const json = exportPanelValue(value.value, props.defaults);
  emit("export", json);
  if (typeof URL.createObjectURL !== "function") return;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  link.download = "theme.json";
  link.click();
  URL.revokeObjectURL(link.href);
}
function setMode(mode: string): void {
  const next = THEME_PREFERENCES.find((entry) => entry === mode) ?? "system";
  change({ ...value.value, mode: next });
}
function setContrast(contrast: string): void {
  const next = THEME_CONTRASTS.find((entry) => entry === contrast) ?? "system";
  change({ ...value.value, contrast: next });
}
function updateScheme(scheme: "light" | "dark", patch: Partial<ThemeSchemeValue>): void {
  change({ ...value.value, [scheme]: { ...value.value[scheme], ...patch } });
}
function reset(): void {
  const base = defaultValue(props.defaults);
  stored.value = undefined;
  model.value = base;
  syncStore.value.write(props.storageName, undefined, props.defaults);
  emit("reset");
}

const modeOptions = computed<PanelOption[]>(() => THEME_PREFERENCES.map((mode: ThemePreference) => ({ value: mode, label: t.value[mode] })));
const contrastOptions = computed<PanelOption[]>(() => [
  { value: "default", label: t.value.contrastDefault },
  { value: "strong", label: t.value.contrastStrong },
  { value: "system", label: t.value.contrastSystem },
]);
const presetOptionsFor = (scheme: "light" | "dark"): PanelOption[] =>
  presetsForMode(props.defaults, scheme).map((entry) => ({
    value: entry.id,
    label: t.value.presetNames[entry.id] ?? entry.id,
    dots: [entry.paper, entry.surface, entry.accent],
  }));
const lightPresetOptions = computed(() => presetOptionsFor("light"));
const darkPresetOptions = computed(() => presetOptionsFor("dark"));

const accentOptionsFor = (scheme: "light" | "dark", ownAccent: string): PanelOption[] => [
  { value: "", label: t.value.accentOwn, dots: [ownAccent] },
  ...THEME_ACCENTS.map((entry) => ({ value: entry.id, label: t.value.accentNames[entry.id] ?? entry.id, dots: [entry[scheme]] })),
];
const lightAccentOptions = computed(() => accentOptionsFor("light", lightPreset.value.accent));
const darkAccentOptions = computed(() => accentOptionsFor("dark", darkPreset.value.accent));

const accentChoiceFor = (scheme: "light" | "dark", accent: string): string =>
  THEME_ACCENTS.find((entry) => entry[scheme] === accent)?.id ?? (accent === "" ? "" : "custom");
const lightAccentChoice = computed(() => accentChoiceFor("light", value.value.light.accent));
const darkAccentChoice = computed(() => accentChoiceFor("dark", value.value.dark.accent));

function pickAccent(scheme: "light" | "dark", id: string): void {
  updateScheme(scheme, { accent: accentColor(id, scheme) });
}

function target(): HTMLElement | undefined {
  return props.root ?? (typeof document === "undefined" ? undefined : document.documentElement);
}
function paint(): void {
  const element = target();
  if (props.apply && element !== undefined) {
    applyPanelValue(value.value, props.defaults, {
      root: element,
      prefersDark: prefersDark.value,
      prefersMoreContrast: prefersMoreContrast.value,
    });
  }
}

let darkQuery: MediaQueryList | undefined;
let contrastQuery: MediaQueryList | undefined;
let unsubSync: (() => void) | undefined;

function onScheme(event: MediaQueryListEvent): void {
  prefersDark.value = event.matches;
  paint();
}
function onContrast(event: MediaQueryListEvent): void {
  prefersMoreContrast.value = event.matches;
  paint();
}
function onExternalUpdate(next: ThemePanelValue): void {
  stored.value = next;
  model.value = next;
  paint();
}

onMounted(() => {
  paint();
  try {
    darkQuery = globalThis.matchMedia("(prefers-color-scheme: dark)");
    darkQuery.addEventListener("change", onScheme);
  } catch {
    // No matchMedia: `system` stays light.
  }
  try {
    contrastQuery = globalThis.matchMedia("(prefers-contrast: more)");
    contrastQuery.addEventListener("change", onContrast);
  } catch {
    // No matchMedia: `system` stays default contrast.
  }
  unsubSync = syncStore.value.subscribe(props.storageName, props.defaults, onExternalUpdate);
  void syncStore.value.reconcile(props.storageName, props.defaults, onExternalUpdate);
});
onBeforeUnmount(() => {
  darkQuery?.removeEventListener("change", onScheme);
  contrastQuery?.removeEventListener("change", onContrast);
  unsubSync?.();
});

watch([value, () => props.root], paint);
const previewStyle = computed(() => ({
  "--ui-pv-paper": colors.value.paper,
  "--ui-pv-surface": colors.value.surface,
  "--ui-pv-ink": colors.value.ink,
  "--ui-pv-muted": colors.value.muted,
  "--ui-pv-border": colors.value.border,
  "--ui-pv-accent": colors.value.accent,
  "--ui-pv-on-accent": colors.value.onAccent,
}));
</script>

<template>
  <section class="ui-theme-panel" :aria-labelledby="titleId">
    <header class="ui-theme-panel__head">
      <h2 :id="titleId" class="ui-theme-panel__title">{{ t.title }}</h2>
      <div class="ui-theme-panel__actions">
        <button v-if="exportable" type="button" class="ui-theme-panel__button" @click="exportTheme">{{ t.exportTheme }}</button>
        <button type="button" class="ui-theme-panel__button" @click="reset">{{ t.reset }}</button>
      </div>
    </header>
    <ThemePanelChoice :model-value="value.mode" :legend="t.mode" :options="modeOptions" @update:model-value="setMode" />
    <ThemePanelChoice :model-value="value.contrast" :legend="t.contrast" :options="contrastOptions" @update:model-value="setContrast" />
    <slot name="basics" />

    <section class="ui-theme-panel__scheme" :aria-labelledby="lightTitleId">
      <h3 :id="lightTitleId" class="ui-theme-panel__scheme-title">{{ t.lightTheme }}</h3>
      <ThemePanelChoice
        :model-value="lightPreset.id"
        :legend="t.presets"
        :options="lightPresetOptions"
        @update:model-value="updateScheme('light', { preset: $event })"
      />
      <ThemePanelChoice
        :model-value="lightAccentChoice"
        :legend="t.accent"
        :options="lightAccentOptions"
        @update:model-value="pickAccent('light', $event)"
      />
      <ThemePanelColor
        :model-value="value.light.accent"
        :label="t.customAccent"
        :against="[lightColors.paper]"
        :against-name="t.againstPage"
        :text="t"
        :fallback="lightPreset.accent"
        :min="contrastMin"
        @update:model-value="updateScheme('light', { accent: $event })"
      />
      <ThemePanelColor
        :model-value="value.light.background"
        :label="t.customBackground"
        :against="[lightColors.ink, lightColors.accent]"
        :against-name="t.againstText"
        :text="t"
        :fallback="lightPreset.paper"
        :min="contrastMin"
        @update:model-value="updateScheme('light', { background: $event })"
      />
      <ThemePanelColor
        :model-value="value.light.foreground"
        :label="t.customForeground"
        :against="[lightColors.paper]"
        :against-name="t.againstBackground"
        :text="t"
        :fallback="lightPreset.ink"
        :min="contrastMin"
        @update:model-value="updateScheme('light', { foreground: $event })"
      />
    </section>

    <section class="ui-theme-panel__scheme" :aria-labelledby="darkTitleId">
      <h3 :id="darkTitleId" class="ui-theme-panel__scheme-title">{{ t.darkTheme }}</h3>
      <ThemePanelChoice
        :model-value="darkPreset.id"
        :legend="t.presets"
        :options="darkPresetOptions"
        @update:model-value="updateScheme('dark', { preset: $event })"
      />
      <ThemePanelChoice
        :model-value="darkAccentChoice"
        :legend="t.accent"
        :options="darkAccentOptions"
        @update:model-value="pickAccent('dark', $event)"
      />
      <ThemePanelColor
        :model-value="value.dark.accent"
        :label="t.customAccent"
        :against="[darkColors.paper]"
        :against-name="t.againstPage"
        :text="t"
        :fallback="darkPreset.accent"
        :min="contrastMin"
        @update:model-value="updateScheme('dark', { accent: $event })"
      />
      <ThemePanelColor
        :model-value="value.dark.background"
        :label="t.customBackground"
        :against="[darkColors.ink, darkColors.accent]"
        :against-name="t.againstText"
        :text="t"
        :fallback="darkPreset.paper"
        :min="contrastMin"
        @update:model-value="updateScheme('dark', { background: $event })"
      />
      <ThemePanelColor
        :model-value="value.dark.foreground"
        :label="t.customForeground"
        :against="[darkColors.paper]"
        :against-name="t.againstBackground"
        :text="t"
        :fallback="darkPreset.ink"
        :min="contrastMin"
        @update:model-value="updateScheme('dark', { foreground: $event })"
      />
    </section>

    <div class="ui-theme-panel__preview" :style="previewStyle" role="group" :aria-label="t.preview">
      <slot name="preview" :colors="colors" :scheme="resolved" :contrast="resolvedContrast">
        <p class="ui-theme-panel__sample">{{ t.previewSample }}</p>
        <p class="ui-theme-panel__muted">{{ t.preview }}</p>
        <span class="ui-theme-panel__fake">{{ t.previewButton }}</span>
      </slot>
    </div>
  </section>
</template>
