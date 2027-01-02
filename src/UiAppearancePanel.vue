<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import { APPEARANCE_KEY } from "./theme/appearanceCore";
import { applyAppearance, DEFAULT_APPEARANCE, readAppearance, UI_FONT_SIZES, UI_FONTS, writeAppearance } from "./theme/appearanceState";
import type { AppearanceValue, UiFont } from "./theme/appearanceState";
import { APPEARANCE_TEXT } from "./theme/appearanceText";
import type { AppearanceText } from "./theme/appearanceText";
import { DEFAULT_THEME_PANEL_KEY } from "./theme/themePanelState";
import type { ExtensionStorageArea, ThemePanelDefaults, ThemePanelValue } from "./theme/themePanelState";
import type { ThemePanelLocale, ThemePanelText } from "./theme/themePanelText";
import type { AsyncThemeStorage } from "./theme/themeStorage";
import { uiThemeConfigKey } from "./theme/themeText";
import UiCollapsible from "./UiCollapsible.vue";
import UiThemePanel from "./UiThemePanel.vue";

/**
 * The "Appearance" panel: `UiThemePanel` (mode, contrast, per-scheme colours) with Font and Font size after the contrast,
 * and a collapsed "Advanced settings" section with the Accessibility toggles (reduce motion, the app's right-click menus,
 * simpler views for screen readers) and the `advanced` slot for an app's own controls. The theme choice is `v-model`,
 * the rest `v-model:appearance`, remembered under `ui.appearance.v1` and painted on `<html>` (or `root`); Reset returns
 * both. `fonts` limits the fonts offered. The other props are `UiThemePanel`'s (`compact` and `collapsible` too); `asyncStorage` and `extensionStorage`
 * keep the theme only. Without the panel, `watchStoredAppearance` keeps a page on the choice.
 */
const props = withDefaults(
  defineProps<{
    defaults: ThemePanelDefaults;
    storageName?: string;
    locale?: ThemePanelLocale;
    text?: Partial<AppearanceText>;
    themeText?: Partial<ThemePanelText>;
    fonts?: readonly UiFont[];
    root?: HTMLElement | undefined;
    apply?: boolean;
    asyncStorage?: AsyncThemeStorage | undefined;
    extensionStorage?: ExtensionStorageArea | undefined;
    exportable?: boolean;
    compact?: boolean;
    collapsible?: boolean;
  }>(),
  {
    storageName: DEFAULT_THEME_PANEL_KEY,
    locale: "en",
    text: () => ({}),
    themeText: () => ({}),
    fonts: () => UI_FONTS,
    root: undefined,
    apply: true,
    asyncStorage: undefined,
    extensionStorage: undefined,
    exportable: false,
    compact: false,
    collapsible: false,
  },
);
const theme = defineModel<ThemePanelValue | undefined>({ default: undefined });
const appearance = defineModel<AppearanceValue | undefined>("appearance", { default: undefined });
const emit = defineEmits<{ reset: []; export: [json: string] }>();

const fontId = useId();
const sizeId = useId();
const hintId = useId();
const injected = inject(uiThemeConfigKey, {});
const t = computed<AppearanceText>(() => ({ ...APPEARANCE_TEXT[props.locale], ...injected.appearanceText, ...props.text }));
const stored = ref<AppearanceValue>(readAppearance());
const value = computed(() => appearance.value ?? stored.value);
// A stored size another control wrote (`<ui-appearance>`, an older release) stays visible as its own option.
const sizes = computed(() => [...new Set([...UI_FONT_SIZES, value.value.fontSize])].sort((a, b) => a - b));

const changed = computed(() => (Object.keys(DEFAULT_APPEARANCE) as (keyof AppearanceValue)[]).some((key) => value.value[key] !== DEFAULT_APPEARANCE[key])); // reason: keys of a literal

function change(patch: Partial<AppearanceValue>): void {
  const next = { ...value.value, ...patch };
  stored.value = next;
  appearance.value = next;
  writeAppearance(next);
}
function setFont(event: Event): void {
  const chosen = (event.target as HTMLSelectElement).value; // reason: the listener is on a select
  change({ font: UI_FONTS.find((font) => font === chosen) ?? "default" });
}
function setSize(event: Event): void {
  change({ fontSize: Number((event.target as HTMLSelectElement).value) }); // reason: the listener is on a select
}
const checked = (event: Event): boolean => (event.target as HTMLInputElement).checked; // reason: a checkbox listener
function reset(): void {
  change({ ...DEFAULT_APPEARANCE });
  emit("reset");
}

function paint(): void {
  const element = props.root ?? (typeof document === "undefined" ? undefined : document.documentElement);
  if (props.apply && element !== undefined) applyAppearance(value.value, element);
}
function onStorage(event: StorageEvent): void {
  if (event.key !== null && event.key !== APPEARANCE_KEY) return;
  stored.value = readAppearance();
  appearance.value = stored.value;
}
onMounted(() => {
  paint();
  globalThis.addEventListener("storage", onStorage);
});
onBeforeUnmount(() => globalThis.removeEventListener("storage", onStorage));
watch([value, () => props.root], paint);
</script>

<template>
  <div class="ui-appearance">
    <UiThemePanel
      v-model="theme"
      :defaults="defaults"
      :storage-name="storageName"
      :locale="locale"
      :text="{ title: t.title, ...themeText }"
      :root="root"
      :apply="apply"
      :async-storage="asyncStorage"
      :extension-storage="extensionStorage"
      :exportable="exportable"
      :compact="compact"
      :collapsible="collapsible"
      :changed="changed"
      @reset="reset"
      @export="emit('export', $event)"
    >
      <template #basics>
        <div class="ui-appearance__field">
          <label :for="fontId">{{ t.font }}</label>
          <select :id="fontId" class="ui-appearance__select" :value="value.font" @change="setFont">
            <option v-for="font in fonts" :key="font" :value="font">{{ t.fontNames[font] }}</option>
          </select>
        </div>
        <div class="ui-appearance__field">
          <label :for="sizeId">{{ t.fontSize }}</label>
          <select :id="sizeId" class="ui-appearance__select" :value="String(value.fontSize)" :aria-describedby="hintId" @change="setSize">
            <option v-for="size in sizes" :key="size" :value="String(size)">{{ Math.round(size * 100) }} %</option>
          </select>
          <p :id="hintId" class="ui-appearance__hint">{{ t.fontSizeHint }}</p>
        </div>
      </template>
      <template v-if="$slots.preview" #preview="scope">
        <slot name="preview" v-bind="scope" />
      </template>
    </UiThemePanel>
    <UiCollapsible variant="card" :heading-level="2">
      <template #title>{{ t.advanced }}</template>
      <fieldset class="ui-appearance__group">
        <legend class="ui-appearance__legend">{{ t.accessibility }}</legend>
        <label class="ui-appearance__check">
          <input type="checkbox" :checked="value.motion === 'reduce'" @change="change({ motion: checked($event) ? 'reduce' : 'system' })" />
          {{ t.reduceMotion }}
        </label>
        <label class="ui-appearance__check">
          <input type="checkbox" :checked="value.customContextMenus" @change="change({ customContextMenus: checked($event) })" />
          {{ t.customContextMenus }}
        </label>
        <label class="ui-appearance__check">
          <input type="checkbox" :checked="value.screenReaderMode" @change="change({ screenReaderMode: checked($event) })" />
          {{ t.screenReaderMode }}
        </label>
      </fieldset>
      <slot name="advanced" />
    </UiCollapsible>
  </div>
</template>
