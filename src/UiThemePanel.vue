<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";

import "./theme/themePanel.css";
import { normalizeHex } from "./forms/colorField";
import type { ThemePreference } from "./theme/theme";
import {
  contrastRatio,
  DEFAULT_THEME_ACCENTS,
  DEFAULT_THEME_PANEL_TEXT,
  DEFAULT_THEME_PRESETS,
  findPreset,
  MIN_CONTRAST,
  nearestPassing,
  readableOn,
  resolveThemeTokens,
} from "./theme/themePanel";
import type { ThemeAccent, ThemePanelText, ThemePanelValue, ThemePreset } from "./theme/themePanel";
import UiColorField from "./UiColorField.vue";
import UiThemeSwitch from "./UiThemeSwitch.vue";

/**
 * "Theme and colours": the mode (light, dark or follow the system, `UiThemeSwitch` segmented), a list of named presets
 * (token sets of background, surface, text, accent and border; filtered by the mode's light or dark scheme), accent
 * swatches with names, a custom accent and a custom background, a live preview and Reset. The model is
 * `{ mode, preset, accent?, background? }` with `v-model`; the component never touches the page: apply the value with
 * `applyThemeTokens` (and `useTheme` for the mode). Brand defaults are props, nothing is imported from a brand
 * tool: `presets`, `allowedPresets` (ids; all when empty), `defaultPreset`, `defaultAccent`, `defaultMode`, `accents`.
 * A custom accent or background that fails WCAG AA (4.5:1) is refused: it is not written to the model, a warning
 * names the ratio and offers the nearest passing colour. Reset returns to the brand default (`reset` event too).
 * The chosen preset shows a check and a thicker border, never only a colour. Texts come from the `text` prop.
 */
const props = withDefaults(
  defineProps<{
    presets?: readonly ThemePreset[];
    allowedPresets?: readonly string[];
    accents?: readonly ThemeAccent[];
    defaultPreset?: string | undefined;
    defaultAccent?: string | undefined;
    defaultMode?: ThemePreference;
    text?: Partial<ThemePanelText>;
  }>(),
  {
    presets: () => DEFAULT_THEME_PRESETS,
    allowedPresets: () => [],
    accents: () => DEFAULT_THEME_ACCENTS,
    defaultPreset: undefined,
    defaultAccent: undefined,
    defaultMode: "system",
    text: () => ({}),
  },
);
const emit = defineEmits<{ reset: [] }>();
const model = defineModel<ThemePanelValue>({ required: true });

const labels = computed<ThemePanelText>(() => ({ ...DEFAULT_THEME_PANEL_TEXT, ...props.text }));

function safePrefersDark(): boolean {
  try {
    return globalThis.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}
const prefersDark = ref(safePrefersDark());
let query: MediaQueryList | undefined;
function onScheme(event: MediaQueryListEvent): void {
  prefersDark.value = event.matches;
}
onMounted(() => {
  try {
    query = globalThis.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", onScheme);
  } catch {
    // No matchMedia: system stays light.
  }
});
onBeforeUnmount(() => query?.removeEventListener("change", onScheme));

const scheme = computed<"light" | "dark">(() => (model.value.mode === "system" ? (prefersDark.value ? "dark" : "light") : model.value.mode));
const allowed = computed(() => (props.allowedPresets.length === 0 ? props.presets : props.presets.filter((p) => props.allowedPresets.includes(p.id))));
const visible = computed(() => {
  const ofScheme = allowed.value.filter((p) => p.scheme === scheme.value);
  return ofScheme.length > 0 ? ofScheme : allowed.value;
});
const preset = computed(() => findPreset(allowed.value, model.value.preset));
const tokens = computed(() => resolveThemeTokens({ ...model.value, preset: preset.value?.id ?? model.value.preset }, allowed.value));

function patch(next: Partial<ThemePanelValue>): void {
  const merged: ThemePanelValue = { ...model.value, ...next };
  if (merged.accent === undefined) delete merged.accent;
  if (merged.background === undefined) delete merged.background;
  model.value = merged;
}

function pickPresetFor(nextScheme: "light" | "dark"): string | undefined {
  const pool = allowed.value.filter((p) => p.scheme === nextScheme);
  const list = pool.length > 0 ? pool : allowed.value;
  if (list.some((p) => p.id === model.value.preset)) return undefined;
  return (list.find((p) => p.id === props.defaultPreset) ?? list[0])?.id;
}
function onMode(mode: ThemePreference): void {
  const nextScheme = mode === "system" ? (prefersDark.value ? "dark" : "light") : mode;
  const nextPreset = pickPresetFor(nextScheme);
  patch(nextPreset === undefined ? { mode } : { mode, preset: nextPreset });
}
function onPreset(id: string): void {
  patch({ preset: id });
}

// Custom colours: the drafts show what the person typed or picked; only a passing colour reaches the model.
const accentDraft = ref(model.value.accent ?? "");
const backgroundDraft = ref(model.value.background ?? "");
watch(() => model.value.accent, (value) => { accentDraft.value = value ?? ""; });
watch(() => model.value.background, (value) => { backgroundDraft.value = value ?? ""; });

const baseText = computed(() => preset.value?.tokens.text ?? "#000000");
const baseAccent = computed(() => model.value.accent ?? preset.value?.tokens.accent ?? "#000000");

interface Refusal {
  kind: "accent" | "background";
  color: string;
  ratio: number;
  nearest: string | undefined;
}
const accentRefusal = ref<Refusal | null>(null);
const backgroundRefusal = ref<Refusal | null>(null);

function backgroundBackdrop(): string {
  const custom = model.value.background === undefined ? null : normalizeHex(model.value.background);
  return custom !== null && contrastRatio(baseText.value, custom) >= MIN_CONTRAST ? custom : (preset.value?.tokens.background ?? "#FFFFFF");
}
function onAccent(value: string): void {
  const color = normalizeHex(value);
  if (value.trim() === "") {
    accentRefusal.value = null;
    if (model.value.accent !== undefined) patch({ accent: undefined });
    return;
  }
  if (color === null || color === model.value.accent) return;
  const backdrop = backgroundBackdrop();
  const ratio = contrastRatio(color, backdrop);
  if (ratio >= MIN_CONTRAST) {
    accentRefusal.value = null;
    patch({ accent: color });
  } else {
    accentRefusal.value = { kind: "accent", color, ratio, nearest: nearestPassing(color, (c) => contrastRatio(c, backdrop) >= MIN_CONTRAST) };
  }
}
function onBackground(value: string): void {
  const color = normalizeHex(value);
  if (value.trim() === "") {
    backgroundRefusal.value = null;
    if (model.value.background !== undefined) patch({ background: undefined });
    return;
  }
  if (color === null || color === model.value.background) return;
  const passes = (c: string): boolean => contrastRatio(baseText.value, c) >= MIN_CONTRAST && contrastRatio(baseAccent.value, c) >= MIN_CONTRAST;
  const ratio = Math.min(contrastRatio(baseText.value, color), contrastRatio(baseAccent.value, color));
  if (passes(color)) {
    backgroundRefusal.value = null;
    patch({ background: color });
  } else {
    backgroundRefusal.value = { kind: "background", color, ratio, nearest: nearestPassing(color, passes) };
  }
}
watch(accentDraft, onAccent);
watch(backgroundDraft, onBackground);

function useNearest(refusal: Refusal): void {
  if (refusal.nearest === undefined) return;
  if (refusal.kind === "accent") accentDraft.value = refusal.nearest;
  else backgroundDraft.value = refusal.nearest;
}
function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/gu, (_, key: string) => values[key] ?? "");
}
function issueText(refusal: Refusal): string {
  const template = refusal.kind === "accent" ? labels.value.accentRefused : labels.value.backgroundRefused;
  return fill(template, { c: refusal.color, r: refusal.ratio.toFixed(1) });
}

const brandDefault = computed<ThemePanelValue>(() => {
  const id = (allowed.value.find((p) => p.id === props.defaultPreset) ?? allowed.value[0])?.id ?? model.value.preset;
  const value: ThemePanelValue = { mode: props.defaultMode, preset: id };
  const accent = props.defaultAccent === undefined ? null : normalizeHex(props.defaultAccent);
  if (accent !== null) value.accent = accent;
  return value;
});
const atDefault = computed(() => {
  const a = model.value;
  const b = brandDefault.value;
  return a.mode === b.mode && a.preset === b.preset && a.accent === b.accent && a.background === undefined;
});
function reset(): void {
  accentRefusal.value = null;
  backgroundRefusal.value = null;
  model.value = { ...brandDefault.value };
  accentDraft.value = brandDefault.value.accent ?? "";
  backgroundDraft.value = "";
  emit("reset");
}

const previewStyle = computed(() => {
  const t = tokens.value;
  if (t === undefined) return {};
  return { "--tp-bg": t.background, "--tp-surface": t.surface, "--tp-text": t.text, "--tp-accent": t.accent, "--tp-border": t.border, "--tp-on-accent": readableOn(t.accent) };
});
const ratioText = computed(() => {
  const t = tokens.value;
  if (t === undefined) return "";
  const ratio = contrastRatio(t.accent, t.background);
  return fill(labels.value.ratio, { r: ratio.toFixed(1), v: ratio >= MIN_CONTRAST ? "AA" : "below AA" });
});
const accentPalette = computed(() => props.accents.map((a) => ({ color: a.color, name: a.name })));
const CHECK = "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z";
const uid = useId();
</script>

<template>
  <section class="ui-tp" :aria-label="labels.title">
    <div class="ui-tp__head">
      <UiThemeSwitch variant="segmented" :model-value="model.mode" :text="{ label: labels.mode }" @update:model-value="onMode" />
      <button type="button" class="ui-tp__reset" :disabled="atDefault" @click="reset">{{ labels.reset }}</button>
    </div>

    <fieldset class="ui-tp__section">
      <legend class="ui-tp__legend">{{ labels.presets }}</legend>
      <div class="ui-tp__presets">
        <label v-for="p in visible" :key="p.id" class="ui-tp__preset">
          <input
            class="ui-tp__input"
            type="radio"
            :name="`ui-tp-${uid}`"
            :value="p.id"
            :checked="preset?.id === p.id"
            @change="onPreset(p.id)"
          />
          <span class="ui-tp__dots" aria-hidden="true">
            <span class="ui-tp__dot" :style="{ background: p.tokens.background }"></span>
            <span class="ui-tp__dot" :style="{ background: p.tokens.accent }"></span>
          </span>
          <span class="ui-tp__name">{{ p.name }}</span>
          <svg class="ui-tp__check" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="CHECK" /></svg>
        </label>
      </div>
    </fieldset>

    <div class="ui-tp__section">
      <UiColorField v-model="accentDraft" :palette="accentPalette" :label="labels.accent" />
      <p v-if="accentRefusal" class="ui-tp__issue" role="alert">
        <span>{{ issueText(accentRefusal) }}</span>
        <button v-if="accentRefusal.nearest" type="button" class="ui-tp__use" @click="useNearest(accentRefusal)">{{ fill(labels.useNearest, { c: accentRefusal.nearest }) }}</button>
        <span v-else>{{ labels.noNearest }}</span>
      </p>
    </div>

    <div class="ui-tp__section">
      <UiColorField v-model="backgroundDraft" :label="labels.background" />
      <p v-if="backgroundRefusal" class="ui-tp__issue" role="alert">
        <span>{{ issueText(backgroundRefusal) }}</span>
        <button v-if="backgroundRefusal.nearest" type="button" class="ui-tp__use" @click="useNearest(backgroundRefusal)">{{ fill(labels.useNearest, { c: backgroundRefusal.nearest }) }}</button>
        <span v-else>{{ labels.noNearest }}</span>
      </p>
    </div>

    <div class="ui-tp__section">
      <p class="ui-tp__legend">{{ labels.preview }}</p>
      <div class="ui-tp__preview" :style="previewStyle" data-testid="preview">
        <div class="ui-tp__card" aria-hidden="true">
          <p class="ui-tp__title">{{ preset?.name }}</p>
          <span class="ui-tp__link">{{ labels.link }}</span>
          <span class="ui-tp__sample">{{ labels.sample }}</span>
        </div>
      </div>
      <p class="ui-tp__ratio">{{ ratioText }}</p>
    </div>
  </section>
</template>
