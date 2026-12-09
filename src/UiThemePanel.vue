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
  defaultValue,
  presetForMode,
  presetsForMode,
  readPanelValue,
  sanitizeValue,
  themeColors,
  writePanelPaint,
  writePanelValue,
} from "./theme/themePanelState";
import type { ThemePanelDefaults, ThemePanelValue } from "./theme/themePanelState";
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
 * English, Ukrainian or Russian set; `text` or `uiThemeConfigKey.panelText` override single strings.
 */
const props = withDefaults(
  defineProps<{
    defaults: ThemePanelDefaults;
    storageName?: string;
    locale?: ThemePanelLocale;
    text?: Partial<ThemePanelText>;
    root?: HTMLElement | undefined;
    apply?: boolean;
  }>(),
  { storageName: DEFAULT_THEME_PANEL_KEY, locale: "en", text: () => ({}), root: undefined, apply: true },
);
const model = defineModel<ThemePanelValue | undefined>({ default: undefined });
const emit = defineEmits<{ reset: [] }>();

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
}
function setMode(mode: string): void {
  const next = THEME_PREFERENCES.find((entry) => entry === mode) ?? "system";
  change({ ...value.value, mode: next, preset: presetForMode(props.defaults, resolveTheme(next, prefersDark.value)).id });
}
function reset(): void {
  model.value = defaultValue(props.defaults);
  writePanelValue(props.storageName, undefined);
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
onMounted(() => {
  paint();
  try {
    query = globalThis.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", onScheme);
  } catch {
    // No matchMedia: `system` stays light.
  }
});
onBeforeUnmount(() => query?.removeEventListener("change", onScheme));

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
      <button type="button" class="ui-theme-panel__button" @click="reset">{{ t.reset }}</button>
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
