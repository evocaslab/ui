<script setup lang="ts">
import { computed, useId } from "vue";

import "./themePanel.css";
import UiCollapsible from "../UiCollapsible.vue";
import ThemePanelChoice from "./ThemePanelChoice.vue";
import type { PanelOption } from "./ThemePanelChoice.vue";
import ThemePanelColor from "./ThemePanelColor.vue";
import ThemePanelState from "./ThemePanelState.vue";
import { accentColor, presetForScheme, presetsForMode, themeColors } from "./themePanelState";
import type { ResolvedContrast, ThemePanelDefaults, ThemeSchemeValue } from "./themePanelState";
import type { ThemePanelText } from "./themePanelText";
import { THEME_ACCENTS } from "./themePresets";

/**
 * Internal: the presets, accents and custom colours of one scheme, as a titled section or, with `compact`, as a closed
 * collapsible whose title names the current choice and whose custom colours fold once more. Used by `UiThemePanel`;
 * not exported.
 */
const props = defineProps<{
  scheme: "light" | "dark";
  defaults: ThemePanelDefaults;
  contrast: ResolvedContrast;
  min: number;
  text: ThemePanelText;
  compact: boolean;
}>();
const model = defineModel<ThemeSchemeValue>({ required: true });

const titleId = useId();
const title = computed(() => (props.scheme === "light" ? props.text.lightTheme : props.text.darkTheme));
const preset = computed(() => presetForScheme(model.value, props.defaults, props.scheme));
const colors = computed(() => themeColors(model.value, preset.value, props.contrast));
const presetOptions = computed<PanelOption[]>(() =>
  presetsForMode(props.defaults, props.scheme).map((entry) => ({
    value: entry.id,
    label: props.text.presetNames[entry.id] ?? entry.id,
    dots: [entry.paper, entry.surface, entry.accent],
  })),
);
const accentOptions = computed<PanelOption[]>(() => [
  { value: "", label: props.text.accentOwn, dots: [preset.value.accent] },
  ...THEME_ACCENTS.map((entry) => ({ value: entry.id, label: props.text.accentNames[entry.id] ?? entry.id, dots: [entry[props.scheme]] })),
]);
const swatch = computed(() => THEME_ACCENTS.find((entry) => entry[props.scheme] === model.value.accent));
const accentChoice = computed(() => swatch.value?.id ?? (model.value.accent === "" ? "" : "custom"));

/** The three custom colours: what each must read against. */
const customs = computed(() => [
  {
    key: "accent" as const,
    label: props.text.customAccent,
    against: [colors.value.paper],
    againstName: props.text.againstPage,
    fallback: preset.value.accent,
  },
  {
    key: "background" as const,
    label: props.text.customBackground,
    against: [colors.value.ink, colors.value.accent],
    againstName: props.text.againstText,
    fallback: preset.value.paper,
  },
  {
    key: "foreground" as const,
    label: props.text.customForeground,
    against: [colors.value.paper],
    againstName: props.text.againstBackground,
    fallback: preset.value.ink,
  },
]);

const chosenCustoms = computed(() =>
  [swatch.value === undefined ? model.value.accent : "", model.value.background, model.value.foreground].filter((color) => color !== ""),
);
const choice = computed(() =>
  [
    props.text.presetNames[preset.value.id] ?? preset.value.id,
    swatch.value === undefined ? "" : (props.text.accentNames[swatch.value.id] ?? swatch.value.id),
    chosenCustoms.value.length > 0 ? props.text.customColors : "",
  ]
    .filter((part) => part !== "")
    .join(", "),
);

function update(patch: Partial<ThemeSchemeValue>): void {
  model.value = { ...model.value, ...patch };
}
</script>

<template>
  <UiCollapsible v-if="compact" class="ui-theme-panel__fold" variant="card" :heading-level="3">
    <template #title>
      <ThemePanelState :title="title" :state="choice" :dots="[colors.paper, colors.surface, colors.accent]" />
    </template>
    <div class="ui-theme-panel__body">
      <ThemePanelChoice :model-value="preset.id" :legend="text.presets" :options="presetOptions" @update:model-value="update({ preset: $event })" />
      <ThemePanelChoice
        :model-value="accentChoice"
        :legend="text.accent"
        :options="accentOptions"
        @update:model-value="update({ accent: accentColor($event, scheme) })"
      />
      <UiCollapsible class="ui-theme-panel__fold" variant="card" :heading-level="4">
        <template #title>
          <ThemePanelState :title="text.customColors" :state="chosenCustoms.join(', ') || text.customNone" :dots="chosenCustoms" />
        </template>
        <div class="ui-theme-panel__body">
          <ThemePanelColor
            v-for="custom in customs"
            :key="custom.key"
            :model-value="model[custom.key]"
            :label="custom.label"
            :against="custom.against"
            :against-name="custom.againstName"
            :text="text"
            :fallback="custom.fallback"
            :min="min"
            @update:model-value="update({ [custom.key]: $event })"
          />
        </div>
      </UiCollapsible>
    </div>
  </UiCollapsible>
  <section v-else class="ui-theme-panel__scheme" :aria-labelledby="titleId">
    <h3 :id="titleId" class="ui-theme-panel__scheme-title">{{ title }}</h3>
    <ThemePanelChoice :model-value="preset.id" :legend="text.presets" :options="presetOptions" @update:model-value="update({ preset: $event })" />
    <ThemePanelChoice
      :model-value="accentChoice"
      :legend="text.accent"
      :options="accentOptions"
      @update:model-value="update({ accent: accentColor($event, scheme) })"
    />
    <ThemePanelColor
      v-for="custom in customs"
      :key="custom.key"
      :model-value="model[custom.key]"
      :label="custom.label"
      :against="custom.against"
      :against-name="custom.againstName"
      :text="text"
      :fallback="custom.fallback"
      :min="min"
      @update:model-value="update({ [custom.key]: $event })"
    />
  </section>
</template>
