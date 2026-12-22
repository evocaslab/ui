<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./theme/themePanel.css";
import { resolveTheme, systemPrefersDark, THEME_PREFERENCES } from "./theme/theme";
import type { ThemePreference } from "./theme/theme";
import ThemePanelChoice from "./theme/ThemePanelChoice.vue";
import type { PanelOption } from "./theme/ThemePanelChoice.vue";
import ThemePanelColor from "./theme/ThemePanelColor.vue";
import {
  accentColor,
  activePreset,
  applyPanelValue,
  DEFAULT_THEME_PANEL_KEY,
  adoptPanelValue,
  defaultValue,
  exportPanelValue,
  presetForMode,
  presetsForMode,
  readExtensionPanelValue,
  readPanelValue,
  sanitizeValue,
  themeColors,
  writeExtensionPanelValue,
  writePanelPaint,
  writePanelValue,
} from "./theme/themePanelState";
import type { ExtensionStorageArea, ThemePanelDefaults, ThemePanelValue } from "./theme/themePanelState";
import { THEME_PANEL_TEXT } from "./theme/themePanelText";
import type { ThemePanelLocale, ThemePanelText } from "./theme/themePanelText";
import { THEME_ACCENTS } from "./theme/themePresets";
import { uiThemeConfigKey } from "./theme/themeText";

/**
 * The "Theme and colors" panel: light, dark or follow the system; a list of named presets (each is light or dark, and
 * the mode filters the list); accent swatches with visible names; a custom accent and a custom background that are
 * applied only when they read at WCAG AA (otherwise a warning and the nearest passing colour); a live preview; Reset to
 * the brand default. `defaults` is a plain object an app fills from its brand config (`preset`, `accent`,
 * `allowedPresets`, optionally `mode`). The choice is bound with `v-model`, remembered in `localStorage` under
 * `storageName`, and written to the page (`data-theme`, `color-scheme` and the `--ui-paper`, `--ui-surface`, `--ui-ink`,
 * `--ui-muted`, `--ui-border-strong`, `--ui-primary`, `--ui-primary-text`, `--ui-on-primary` variables on `<html>`, or on
 * `root`) as it changes. `apply` off leaves the page alone and shows only the preview. Texts: `locale` picks the built-in
 * English, Ukrainian or Russian set; `text` or `uiThemeConfigKey.panelText` override single strings. In a browser
 * extension pass `extensionStorage` (`chrome.storage.local`): the choice is then also kept there, read from it when the
 * panel opens and followed when another window changes it. `exportable` adds an "Export theme" button that saves the
 * choice and its colour variables as a JSON file and emits `export` with the text. Without the panel,
 * `watchStoredPanelValue` keeps a page on the choice, and `theme-panel-init.js` paints it first under a strict CSP.
 */
const props = withDefaults(
  defineProps<{
    defaults: ThemePanelDefaults;
    storageName?: string;
    locale?: ThemePanelLocale;
    text?: Partial<ThemePanelText>;
    root?: HTMLElement | undefined;
    apply?: boolean;
    extensionStorage?: ExtensionStorageArea | undefined;
    exportable?: boolean;
  }>(),
  { storageName: DEFAULT_THEME_PANEL_KEY, locale: "en", text: () => ({}), root: undefined, apply: true, extensionStorage: undefined, exportable: false },
);
const model = defineModel<ThemePanelValue | undefined>({ default: undefined });
const emit = defineEmits<{ reset: []; export: [json: string] }>();

const titleId = useId();
const prefersDark = ref(systemPrefersDark());
const injected = inject(uiThemeConfigKey, {});
const t = computed<ThemePanelText>(() => ({ ...THEME_PANEL_TEXT[props.locale], ...injected.panelText, ...props.text }));

const stored = readPanelValue(props.storageName, props.defaults);
const value = computed(() => model.value ?? stored ?? defaultValue(props.defaults));
const resolved = computed(() => resolveTheme(value.value.mode, prefersDark.value));
const preset = computed(() => activePreset(value.value, props.defaults, prefersDark.value));
const colors = computed(() => themeColors(value.value, preset.value));

function change(next: ThemePanelValue): void {
  const clean = sanitizeValue(next, props.defaults, prefersDark.value);
  model.value = clean;
  writePanelValue(props.storageName, clean);
  writePanelPaint(props.storageName, clean, props.defaults);
  if (props.extensionStorage !== undefined) void writeExtensionPanelValue(props.extensionStorage, props.storageName, clean);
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
  change({ ...value.value, mode: next, preset: presetForMode(props.defaults, resolveTheme(next, prefersDark.value)).id });
}
function reset(): void {
  model.value = defaultValue(props.defaults);
  writePanelValue(props.storageName, undefined);
  if (props.extensionStorage !== undefined) void writeExtensionPanelValue(props.extensionStorage, props.storageName, undefined);
  emit("reset");
}

const modeOptions = computed<PanelOption[]>(() => THEME_PREFERENCES.map((mode: ThemePreference) => ({ value: mode, label: t.value[mode] })));
const presetOptions = computed<PanelOption[]>(() =>
  presetsForMode(props.defaults, resolved.value).map((entry) => ({
    value: entry.id,
    label: t.value.presetNames[entry.id] ?? entry.id,
    dots: [entry.paper, entry.surface, entry.accent],
  })),
);
const accentOptions = computed<PanelOption[]>(() => [
  { value: "", label: t.value.accentOwn, dots: [preset.value.accent] },
  ...THEME_ACCENTS.map((entry) => ({ value: entry.id, label: t.value.accentNames[entry.id] ?? entry.id, dots: [entry[resolved.value]] })),
]);
const accentChoice = computed(() => THEME_ACCENTS.find((entry) => entry[resolved.value] === value.value.accent)?.id ?? (value.value.accent === "" ? "" : "custom"));

function pickAccent(id: string): void {
  change({ ...value.value, accent: accentColor(id, resolved.value) });
}
const setAccent = (accent: string): void => change({ ...value.value, accent });
const setBackground = (background: string): void => change({ ...value.value, background });

function target(): HTMLElement | undefined {
  return props.root ?? (typeof document === "undefined" ? undefined : document.documentElement);
}
function paint(): void {
  const element = target();
  if (props.apply && element !== undefined) applyPanelValue(value.value, props.defaults, { root: element, prefersDark: prefersDark.value });
}

let query: MediaQueryList | undefined;
function onScheme(event: MediaQueryListEvent): void {
  prefersDark.value = event.matches;
  paint();
}
// The extension's storage is the source of truth when given: take its value now and whenever another window changes it.
function pullExtension(forget: boolean): void {
  const area = props.extensionStorage;
  if (area === undefined) return;
  void readExtensionPanelValue(area, props.storageName, props.defaults).then((next) => {
    if (next === undefined && !forget) return;
    adoptPanelValue(props.storageName, next, props.defaults);
    model.value = next;
  });
}
function onExtensionChanged(changes: Record<string, { newValue?: unknown }>): void {
  if (props.storageName in changes) pullExtension(true);
}
onMounted(() => {
  pullExtension(false);
  props.extensionStorage?.onChanged?.addListener(onExtensionChanged);
  paint();
  try {
    query = globalThis.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", onScheme);
  } catch {
    // No matchMedia: `system` stays light.
  }
});
onBeforeUnmount(() => {
  query?.removeEventListener("change", onScheme);
  props.extensionStorage?.onChanged?.removeListener(onExtensionChanged);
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
    <ThemePanelChoice :model-value="preset.id" :legend="t.presets" :options="presetOptions" @update:model-value="change({ ...value, preset: $event })" />
    <ThemePanelChoice :model-value="accentChoice" :legend="t.accent" :options="accentOptions" @update:model-value="pickAccent" />
    <ThemePanelColor :model-value="value.accent" :label="t.customAccent" :against="[colors.paper]" :against-name="t.againstPage" :text="t" :fallback="preset.accent" @update:model-value="setAccent" />
    <ThemePanelColor
      :model-value="value.background"
      :label="t.customBackground"
      :against="[preset.ink, colors.accent]"
      :against-name="t.againstText"
      :text="t"
      :fallback="preset.paper"
      @update:model-value="setBackground"
    />
    <div class="ui-theme-panel__preview" :style="previewStyle" role="group" :aria-label="t.preview">
      <p class="ui-theme-panel__sample">{{ t.previewSample }}</p>
      <p class="ui-theme-panel__muted">{{ t.preview }}</p>
      <span class="ui-theme-panel__fake">{{ t.previewButton }}</span>
    </div>
  </section>
</template>
