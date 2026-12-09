<script setup lang="ts">
import { computed } from "vue";

import ChoiceControl from "./theme/ChoiceControl.vue";
import type { ChoiceOption } from "./theme/ChoiceControl.vue";
import { ICON_MONITOR, ICON_MOON, ICON_SUN } from "./theme/icons";
import { THEME_PREFERENCES } from "./theme/theme";
import type { ThemePreference } from "./theme/theme";
import { useThemeText } from "./theme/themeText";
import type { ThemeText } from "./theme/themeText";

/**
 * Light, dark or follow the system, bound with `v-model`. `variant="menu"` (the default) is one icon button that shows
 * the current mode (sun, moon or monitor) and opens a menu of radio items with a check on the current one; `"segmented"`
 * is the inline group (icon, label, filled and checked when chosen; icon only on a narrow screen). Texts come from
 * `uiThemeConfigKey` or the `text` prop. Use with `useTheme`: `v-model="theme.preference.value"` plus
 * `@update:model-value="theme.setPreference"`.
 */
const props = withDefaults(defineProps<{ text?: Partial<ThemeText>; variant?: "menu" | "segmented" }>(), { variant: "menu" });
const model = defineModel<ThemePreference>({ default: "system" });
const injected = useThemeText();
const labels = computed(() => ({ ...injected, ...props.text }));
const icons: Record<ThemePreference, string> = { light: ICON_SUN, dark: ICON_MOON, system: ICON_MONITOR };
const options = computed<ChoiceOption<ThemePreference>[]>(() =>
  THEME_PREFERENCES.map((value) => ({ value, label: labels.value[value], icon: icons[value] })),
);
</script>

<template>
  <ChoiceControl v-model="model" class="ui-theme-switch" :options="options" :variant="variant" :caption="labels.label" />
</template>
