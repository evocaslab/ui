<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";

import "./theme/themePanel.css";
import { resolveTheme, systemPrefersDark, THEME_PREFERENCES } from "./theme/theme";
import type { ThemePreference } from "./theme/theme";
import { AAA_TEXT, AA_TEXT } from "./theme/themeColors";
import ThemePanelChoice from "./theme/ThemePanelChoice.vue";
import type { PanelOption } from "./theme/ThemePanelChoice.vue";
import ThemePanelPreview from "./theme/ThemePanelPreview.vue";
import ThemePanelScheme from "./theme/ThemePanelScheme.vue";
import ThemePanelShell from "./theme/ThemePanelShell.vue";
import ThemePanelState from "./theme/ThemePanelState.vue";
import {
  applyPanelValue,
  DEFAULT_THEME_PANEL_KEY,
  defaultValue,
  exportPanelValue,
  presetForScheme,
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
import { createThemeSyncStore, extensionThemeStorage } from "./theme/themeStorage";
import type { AsyncThemeStorage } from "./theme/themeStorage";
import { uiThemeConfigKey } from "./theme/themeText";
import UiCollapsible from "./UiCollapsible.vue";

/**
 * The "Theme and colors" panel: light, dark or follow the system; default, strong (AAA 7:1) or system contrast;
 * separate Light and Dark theme sections (named presets, accent swatches, custom accent, background and foreground
 * guarded at WCAG AA / AAA); an optional `basics` slot after the contrast (`UiAppearancePanel` puts the font there); an
 * optional `preview` slot; Reset to the brand default. `compact` is the short form for a dialog or a settings tab: mode
 * and contrast stay in view, the scheme in use comes first, and both schemes, their custom colours and the preview are
 * closed sections that name the current choice. `collapsible` makes the whole panel one closed row that names the mode and
 * the preset in use, open or closed as it was left in this tab. In both forms Reset stands at the end, and only while
 * something differs from the default; `changed` tells it that choices kept beside the panel do. The panel has no ground of its own: it sits on its container's, unless
 * `--ui-theme-panel-bg` gives it one. `defaults` is a plain object an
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
    compact?: boolean;
    collapsible?: boolean;
    changed?: boolean;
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
    compact: false,
    collapsible: false,
    changed: false,
  },
);
const model = defineModel<ThemePanelValue | undefined>({ default: undefined });
const emit = defineEmits<{ reset: []; export: [json: string] }>();

const shell = useTemplateRef<InstanceType<typeof ThemePanelShell>>("shell");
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

const colors = computed(() => {
  const active = value.value[resolved.value];
  return themeColors(active, presetForScheme(active, props.defaults, resolved.value), resolvedContrast.value);
});
const presetInUse = computed(() => presetForScheme(value.value[resolved.value], props.defaults, resolved.value).id);
const choice = computed(() => `${t.value[value.value.mode]}, ${t.value.presetNames[presetInUse.value] ?? presetInUse.value}`);
const short = computed(() => props.compact || props.collapsible);
const resettable = computed(() => {
  const base = defaultValue(props.defaults);
  const { mode, contrast } = value.value;
  const differs = (scheme: "light" | "dark"): boolean =>
    (["preset", "accent", "background", "foreground"] as const).some((key) => value.value[scheme][key] !== base[scheme][key]);
  return props.changed || mode !== base.mode || contrast !== base.contrast || differs("light") || differs("dark");
});
// The short form starts with the scheme one looks at.
const schemes = computed(() => (props.compact && resolved.value === "dark" ? (["dark", "light"] as const) : (["light", "dark"] as const)));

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
function updateScheme(scheme: "light" | "dark", next: ThemeSchemeValue): void {
  change({ ...value.value, [scheme]: next });
}
function reset(): void {
  const base = defaultValue(props.defaults);
  stored.value = undefined;
  model.value = base;
  syncStore.value.write(props.storageName, undefined, props.defaults);
  emit("reset");
  // In the short forms the button goes away with the last difference: focus goes to the first control of the panel.
  if (short.value) void nextTick(() => (shell.value?.$el as HTMLElement | undefined)?.querySelector<HTMLInputElement>("input:checked")?.focus()); // reason: $el is untyped
}

const modeOptions = computed<PanelOption[]>(() => THEME_PREFERENCES.map((mode: ThemePreference) => ({ value: mode, label: t.value[mode] })));
const contrastOptions = computed<PanelOption[]>(() => [
  { value: "default", label: t.value.contrastDefault },
  { value: "strong", label: t.value.contrastStrong },
  { value: "system", label: t.value.contrastSystem },
]);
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
</script>

<template>
  <ThemePanelShell
    ref="shell"
    :title="t.title"
    :state="choice"
    :dots="[colors.paper, colors.surface, colors.accent]"
    :collapsible="collapsible"
    :storage-name="storageName"
  >
    <template v-if="!short" #actions>
      <div class="ui-theme-panel__actions">
        <button v-if="exportable" type="button" class="ui-theme-panel__button" @click="exportTheme">{{ t.exportTheme }}</button>
        <button type="button" class="ui-theme-panel__button" @click="reset">{{ t.reset }}</button>
      </div>
    </template>
    <ThemePanelChoice :model-value="value.mode" :legend="t.mode" :options="modeOptions" @update:model-value="setMode" />
    <ThemePanelChoice :model-value="value.contrast" :legend="t.contrast" :options="contrastOptions" @update:model-value="setContrast" />
    <slot name="basics" />

    <ThemePanelScheme
      v-for="scheme in schemes"
      :key="scheme"
      :model-value="value[scheme]"
      :scheme="scheme"
      :defaults="defaults"
      :contrast="resolvedContrast"
      :min="contrastMin"
      :text="t"
      :compact="compact"
      @update:model-value="updateScheme(scheme, $event)"
    />

    <UiCollapsible v-if="compact" class="ui-theme-panel__fold" variant="card" :heading-level="3">
      <template #title>
        <ThemePanelState
          :title="t.preview"
          :state="resolved === 'dark' ? t.darkTheme : t.lightTheme"
          :dots="[colors.paper, colors.surface, colors.accent]"
        />
      </template>
      <ThemePanelPreview :colors="colors" :text="t">
        <slot name="preview" :colors="colors" :scheme="resolved" :contrast="resolvedContrast" />
      </ThemePanelPreview>
    </UiCollapsible>
    <ThemePanelPreview v-else :colors="colors" :text="t">
      <slot name="preview" :colors="colors" :scheme="resolved" :contrast="resolvedContrast" />
    </ThemePanelPreview>
    <div v-if="short && (exportable || resettable)" class="ui-theme-panel__actions">
      <button v-if="exportable" type="button" class="ui-theme-panel__button" @click="exportTheme">{{ t.exportTheme }}</button>
      <button v-if="resettable" type="button" class="ui-theme-panel__button" @click="reset">{{ t.reset }}</button>
    </div>
  </ThemePanelShell>
</template>
